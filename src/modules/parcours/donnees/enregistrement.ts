import "server-only";
import type { PoolClient } from "pg";
import { journaliserAction } from "@/core/auth/session";
import { aujourdhuiParis } from "@/core/outils";
import { enregistrerFinContrat, lireFinsContrat, poserPreavis, RefusSortie } from "@/workflows/sortie";
import { motifPossible, MOTIFS_SORTIE, ouvrePreavis, type MotifSortie } from "./reglesSortie";
import { sortiesEnCours, sortiesMigrees } from "./sorties";

/*
 * Écriture d'une sortie, commune à « Effectuer une fin de contrat » et à l'import en masse (`src/workflows/sortie-masse.ts`).
 * L'appelant vérifie les droits (service RH ou RH_ADMIN) et ouvre la transaction ; un refus lève `RefusSortie`.
 */

/**
 * Date de fin du contrat et de la fiche, suivi de la sortie, « Préavis en cours » dans la GTA et trace, ensemble ou pas du tout.
 * La trace ne nomme personne et ne donne pas le motif : elle survit à la fiche et ne peut pas être effacée.
 */
export async function enregistrerSortieDans(
  c: PoolClient,
  auteur: number,
  { salarie, motif, fin }: { salarie: number; motif: MotifSortie; fin: string },
): Promise<{ nom: string; jour: string; preavis: boolean }> {
  if ((await sortiesEnCours(c, salarie)).has(salarie)) throw new RefusSortie("Une sortie est déjà en cours pour ce salarié : annulez-la d'abord dans « Sortie en cours ».");
  const jour = aujourdhuiParis();
  const { periode, contrat, ancienne, nom } = await enregistrerFinContrat(c, salarie, fin);
  // Date prévue relue sous verrou ; le refus annule aussi l'écriture qui précède.
  if (!motifPossible(motif, ancienne)) throw new RefusSortie("« Rupture anticipée » est réservée aux contrats qui ont déjà une date de fin prévue (CDD, apprentissage, professionnalisation).");
  const preavis = ouvrePreavis(motif) ? await poserPreavis(c, salarie, jour, fin, auteur) : null;
  const { rows } = await c.query<{ id: number }>(
    `insert into public.parcours_sorties (id_collaborateur, id_periode, motif, date_saisie, saisie_par, date_fin_saisie, ancienne_date_fin, id_preavis)
     values ($1, $2, $3, $4::date, $5, $6::date, $7::date, $8) returning id::int`,
    [salarie, periode, motif, jour, auteur, fin, ancienne, preavis],
  );
  await journaliserAction(
    { action: "EMPLOYEE_EXIT_RECORDED", ressource: { type: "salarie", id: salarie }, metadata: { sortie: rows[0].id, contrat, date_fin: fin, ancienne_date_fin: ancienne } },
    c,
  );
  return { nom, jour, preavis: preavis !== null };
}

/** Sortie enregistrée de chaque salarié (motif en clair, date en vigueur dans le contrat). Annulée, sans date ou suivie d'un nouveau contrat : absente. */
export async function lireMotifsSortie(client: Pick<PoolClient, "query">, salaries: number[]): Promise<Map<number, { motif: string; fin: string }>> {
  if (!salaries.length || !(await sortiesMigrees())) return new Map();
  const { rows } = await client.query<{ salarie: number; motif: MotifSortie; periode: number }>(
    `select id_collaborateur as salarie, motif, id_periode::int as periode from public.parcours_sorties
      where statut = 'EN_COURS' and id_periode is not null and id_collaborateur = any($1::int[]) order by id`,
    [salaries],
  );
  const fins = await lireFinsContrat(rows.map((r) => r.periode), client);
  return new Map(rows.flatMap((r) => {
    const f = fins.get(r.periode);
    return f?.fin && !f.suivi ? [[r.salarie, { motif: MOTIFS_SORTIE[r.motif], fin: f.fin }] as const] : [];
  }));
}
