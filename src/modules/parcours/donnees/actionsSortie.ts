"use server";

import { revalidatePath } from "next/cache";
import { journaliserAction } from "@/core/auth/session";
import { enTransaction } from "@/core/db";
import { aujourdhuiParis, idPositif } from "@/core/outils";
import { annulerFinContrat, enregistrerFinContrat, poserPreavis, RefusSortie, retirerPreavis } from "@/workflows/sortie";
import { exigerParcours } from "./embauches";
import { estMotifSortie, motifPossible, ouvrePreavis } from "./reglesSortie";
import { sortiesEnCours, sortiesMigrees } from "./sorties";

export type ResultatSortie = { ok: true; message: string; fin?: string } | { ok: false; erreur: string };

const refus = (erreur: string): ResultatSortie => ({ ok: false, erreur });
const NON_MIGRE = "La base de données n'est pas encore à jour : cette action n'est pas disponible.";
const fr = (iso: string) => iso.split("-").reverse().join("/");

/** Un refus annule la transaction et devient un message ; toute autre erreur remonte, sans rien avoir enregistré. */
async function tenter(travail: () => Promise<ResultatSortie>): Promise<ResultatSortie> {
  let r: ResultatSortie;
  try {
    r = await travail();
  } catch (e) {
    if (e instanceof RefusSortie) return refus(e.message);
    // Deux envois simultanés pour le même contrat : le second trouve la sortie du premier.
    if ((e as { constraint?: string }).constraint === "parcours_sorties_en_cours_uidx") return refus("Une sortie est déjà en cours pour ce salarié. Rechargez la page.");
    throw e;
  }
  // Effectifs, accès, contrats et plannings de tous les modules changent.
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

/**
 * « Effectuer une fin de contrat » : date de fin du contrat et de la fiche, suivi de la sortie, « Préavis en cours » dans la GTA et trace,
 * ensemble ou pas du tout. La trace ne nomme personne et ne donne pas le motif : elle survit à la fiche et ne peut pas être effacée.
 */
export async function enregistrerSortie(saisie: { salarie: number; motif: string; fin: string }): Promise<ResultatSortie> {
  const u = await exigerParcours();
  const id = idPositif(saisie?.salarie);
  const motif = saisie?.motif;
  const fin = String(saisie?.fin ?? "");
  if (id === null) return refus("Choisissez un salarié.");
  if (!estMotifSortie(motif)) return refus("Choisissez un motif de sortie.");
  if (!(await sortiesMigrees())) return refus(NON_MIGRE);
  return tenter(() =>
    enTransaction(async (c) => {
      if ((await sortiesEnCours(c, id)).has(id)) throw new RefusSortie("Une sortie est déjà en cours pour ce salarié : annulez-la d'abord dans « Sortie en cours ».");
      const jour = aujourdhuiParis();
      const { periode, contrat, ancienne, nom } = await enregistrerFinContrat(c, id, fin);
      // Date prévue relue sous verrou ; le refus annule aussi l'écriture qui précède.
      if (!motifPossible(motif, ancienne)) throw new RefusSortie("« Rupture anticipée » est réservée aux contrats qui ont déjà une date de fin prévue (CDD, apprentissage, professionnalisation).");
      const preavis = ouvrePreavis(motif) ? await poserPreavis(c, id, jour, fin, u.id) : null;
      const { rows } = await c.query<{ id: number }>(
        `insert into public.parcours_sorties (id_collaborateur, id_periode, motif, date_saisie, saisie_par, date_fin_saisie, ancienne_date_fin, id_preavis)
         values ($1, $2, $3, $4::date, $5, $6::date, $7::date, $8) returning id::int`,
        [id, periode, motif, jour, u.id, fin, ancienne, preavis],
      );
      await journaliserAction(
        { action: "EMPLOYEE_EXIT_RECORDED", ressource: { type: "salarie", id }, metadata: { sortie: rows[0].id, contrat, date_fin: fin, ancienne_date_fin: ancienne } },
        c,
      );
      return {
        ok: true,
        fin,
        message: `Sortie de ${nom} enregistrée au ${fr(fin)}.${preavis === null ? "" : ` « Préavis en cours » est posé dans la GTA du ${fr(jour)} au ${fr(fin)}.`}`,
      };
    }),
  );
}

/** « Annuler la sortie », tant que la date de fin n'est pas dépassée : ancienne date rétablie (ou aucune), préavis supprimé, trace. */
export async function annulerSortie(sortie: number): Promise<ResultatSortie> {
  const u = await exigerParcours();
  const id = idPositif(sortie);
  if (id === null) return refus("Sortie introuvable.");
  if (!(await sortiesMigrees())) return refus(NON_MIGRE);
  return tenter(() =>
    enTransaction(async (c) => {
      const { rows } = await c.query<{ salarie: number; periode: number | null; statut: string; ancienne: string | null; saisie: string; preavis: number | null }>(
        `select id_collaborateur as salarie, id_periode::int as periode, statut, ancienne_date_fin::text as ancienne, date_fin_saisie::text as saisie, id_preavis as preavis
           from public.parcours_sorties where id = $1 for update`,
        [id],
      );
      const s = rows[0];
      if (!s) throw new RefusSortie("Sortie introuvable.");
      if (s.statut !== "EN_COURS") throw new RefusSortie("Cette sortie a déjà été annulée.");
      const { fin } = await annulerFinContrat(c, s.salarie, s.periode, s.ancienne);
      if (s.preavis !== null) await retirerPreavis(c, s.preavis, s.salarie);
      await c.query("update public.parcours_sorties set statut = 'ANNULEE', annulee_par = $2, annulee_le = now(), id_preavis = null where id = $1", [id, u.id]);
      await journaliserAction(
        { action: "EMPLOYEE_EXIT_CANCELLED", ressource: { type: "salarie", id: s.salarie }, metadata: { sortie: id, date_fin: s.saisie, date_fin_retablie: fin } },
        c,
      );
      return { ok: true, message: fin ? `Sortie annulée : le contrat se termine de nouveau le ${fr(fin)}.` : "Sortie annulée : le contrat n'a plus de date de fin." };
    }),
  );
}
