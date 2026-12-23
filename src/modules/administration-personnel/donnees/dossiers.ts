import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { purgerEtTracer } from "@/core/securite";
import { CHAMPS_DOSSIER, CHAMPS_SENSIBLES, MASQUE_SENSIBLE, type PersonneACharge, type ValeursDossier } from "./reglesDossier";

/**
 * Rétention de 3 ans après la sortie : supprime les salariés sortis depuis plus de 3 ans (fonction SQL de la
 * migration 0048) et l'inscrit au journal d'audit (`RGPD_PURGE`). Appelée au chargement de l'onglet ; un échec n'empêche pas l'affichage.
 */
export async function purgerDossiersExpires(): Promise<number> {
  try {
    return await purgerEtTracer("salaries");
  } catch (e) {
    console.error("purgerDossiersExpires", e);
    return 0;
  }
}

/** Même calcul que `adp_prochain_matricule()`, sans la purge. */
const PROCHAIN_SANS_PURGE = `select min(s) as m
    from generate_series(1001, coalesce((select max(id_collaborateur) from public.collaborateurs), 1000) + 1) s
   where not exists (select 1 from public.collaborateurs c where c.id_collaborateur = s)`;

/** Prochain matricule attribuable (le plus petit libre à partir de 1001, après la purge). `lectureSeule` : visite guidée, sans purge. */
export async function prochainMatricule(lectureSeule = false): Promise<number | null> {
  // La fonction SQL purge aussi : le faire d'abord ici laisse une trace.
  if (!lectureSeule) await purgerDossiersExpires();
  try {
    const { rows } = await db().query<{ m: number }>(lectureSeule ? PROCHAIN_SANS_PURGE : `select public.adp_prochain_matricule() as m`);
    return rows[0]?.m ?? null;
  } catch (e) {
    console.error("prochainMatricule", e);
    return null;
  }
}

export type SalarieDossier = {
  id_collaborateur: number;
  email: string;
  intitule_poste: string;
  code_service: string;
  date_embauche: string;
  date_sortie: string | null;
};

export type Dossier = { salarie: SalarieDossier; valeurs: ValeursDossier; personnes: PersonneACharge[] };

/**
 * Dossier d'un salarié, pré-rempli avec ce qui existe en base (table centrale + dossier personnel) ;
 * tout champ absent reste vide. NIR et IBAN ne sortent jamais d'ici : seul leur masque est renvoyé.
 */
export async function lireDossier(id: number, client?: PoolClient): Promise<Dossier | null> {
  const q = client ?? db();
  const { rows } = await q.query<SalarieDossier & Record<string, string | null> & { nom: string; prenom: string; date_naissance: string }>(
    `select c.id_collaborateur, c.email, c.intitule_poste, c.code_service, c.date_embauche::text,
            case when c.date_fin_contrat < (now() at time zone 'Europe/Paris')::date then c.date_fin_contrat::text end as date_sortie,
            c.nom, c.prenom, c.date_naissance::text,
            ${CHAMPS_DOSSIER.map((k) => `d.${k}`).join(", ")}
       from public.collaborateurs c
       left join public.adp_dossiers_personnels d using (id_collaborateur)
      where c.id_collaborateur = $1`,
    [id],
  );
  const r = rows[0];
  if (!r) return null;
  const valeurs = { nom: r.nom, prenom: r.prenom, date_naissance: r.date_naissance ?? "" } as ValeursDossier;
  for (const k of CHAMPS_DOSSIER) valeurs[k] = r[k] ?? "";
  for (const k of CHAMPS_SENSIBLES) if (valeurs[k]) valeurs[k] = MASQUE_SENSIBLE;
  const { rows: personnes } = await q.query<PersonneACharge>(
    `select id::int, id::text as cle, nom, prenom, date_naissance::text
       from public.adp_personnes_a_charge where id_collaborateur = $1 order by date_naissance, id`,
    [id],
  );
  return {
    salarie: {
      id_collaborateur: r.id_collaborateur,
      email: r.email,
      intitule_poste: r.intitule_poste,
      code_service: r.code_service,
      date_embauche: r.date_embauche,
      date_sortie: r.date_sortie,
    },
    valeurs,
    personnes,
  };
}
