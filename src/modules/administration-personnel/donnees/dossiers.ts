import "server-only";
import { cache } from "react";
import { db } from "@/core/db";
import { apresReponseUneFoisParJour } from "@/core/outils/quotidien";
import { purgerEtTracer, salarieConserve } from "@/core/securite";
import { CHAMPS_DOSSIER, CHAMPS_SENSIBLES, MASQUE_SENSIBLE, type PersonneACharge, type ValeursDossier } from "./reglesDossier";

/**
 * Rétention de 3 ans après la sortie : supprime les salariés sortis depuis plus de 3 ans (fonction SQL de la
 * migration 0048) et l'inscrit au journal d'audit (`RGPD_PURGE`). Planifiée par l'onglet « Dossier personnel », après l'envoi de la
 * page, une fois par jour et par instance. L'accès n'en dépend pas : toute lecture exclut déjà un dossier échu (`salarieConserve`).
 */
export const planifierPurgeDossiers = () => apresReponseUneFoisParJour("purge-dossiers-salaries", () => purgerEtTracer("salaries"));

/** Même calcul que `adp_prochain_matricule()`, sans la purge : un affichage n'attend ni ne déclenche jamais une suppression. */
const PROCHAIN_MATRICULE = `select min(s) as m
    from generate_series(1001, coalesce((select max(id_collaborateur) from public.collaborateurs), 1000) + 1) s
   where not exists (select 1 from public.collaborateurs c where c.id_collaborateur = s)`;

/** Prochain matricule attribuable : le plus petit libre à partir de 1001 (celui d'un dossier échu ne l'est qu'après sa purge). */
export async function prochainMatricule(): Promise<number | null> {
  try {
    const { rows } = await db().query<{ m: number }>(PROCHAIN_MATRICULE);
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
 * tout champ absent reste vide. NIR et IBAN ne sortent jamais d'ici : seul leur masque est renvoyé. `null` si le salarié n'existe
 * pas ou si son dossier est échu. Lu une fois par requête (titre et contenu de la page).
 */
export const lireDossier = cache(async (id: number): Promise<Dossier | null> => {
  const lirePersonnes = db().query<PersonneACharge>(
    `select id::int, id::text as cle, nom, prenom, date_naissance::text
       from public.adp_personnes_a_charge where id_collaborateur = $1 order by date_naissance, id`,
    [id],
  );
  const lireFiche = db().query<SalarieDossier & Record<string, string | null> & { nom: string; prenom: string; date_naissance: string }>(
    `select c.id_collaborateur, c.email, c.intitule_poste, c.code_service, c.date_embauche::text,
            case when c.date_fin_contrat < (now() at time zone 'Europe/Paris')::date then c.date_fin_contrat::text end as date_sortie,
            c.nom, c.prenom, c.date_naissance::text,
            ${CHAMPS_DOSSIER.map((k) => `d.${k}`).join(", ")}
       from public.collaborateurs c
       left join public.adp_dossiers_personnels d using (id_collaborateur)
      where c.id_collaborateur = $1 and ${salarieConserve("c")}`,
    [id],
  );
  const [{ rows }, { rows: personnes }] = await Promise.all([lireFiche, lirePersonnes]);
  const r = rows[0];
  if (!r) return null;
  const valeurs = { nom: r.nom, prenom: r.prenom, date_naissance: r.date_naissance ?? "" } as ValeursDossier;
  for (const k of CHAMPS_DOSSIER) valeurs[k] = r[k] ?? "";
  for (const k of CHAMPS_SENSIBLES) if (valeurs[k]) valeurs[k] = MASQUE_SENSIBLE;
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
});
