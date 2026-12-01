import "server-only";
import { cache } from "react";
import { db } from "./db";
import type { CollaborateurResume, Dossier } from "./types";

export async function listerCollaborateurs(): Promise<CollaborateurResume[]> {
  const { rows } = await db().query<CollaborateurResume>(
    `select id_collaborateur, nom, prenom, email, type_contrat, code_service, intitule_poste
       from public.collaborateurs order by nom, prenom`,
  );
  return rows;
}

export const lireDossier = cache(async (id: number): Promise<Dossier | null> => {
  const { rows } = await db().query<Dossier>(
    `select c.id_collaborateur, c.nom, c.prenom, c.email, c.type_contrat, c.code_service,
            c.intitule_poste, c.niveau_classification, c.profil_acces, c.niveau_formation,
            c.competences_cles, c.id_manager,
            c.date_naissance::text, c.date_embauche::text, c.date_fin_contrat::text,
            c.taux_temps_travail::float8, c.solde_cp::float8, c.solde_rtt::float8,
            m.nom as manager_nom, m.prenom as manager_prenom, m.intitule_poste as manager_poste
       from public.collaborateurs c
       left join public.collaborateurs m on m.id_collaborateur = c.id_manager
      where c.id_collaborateur = $1`,
    [id],
  );
  return rows[0] ?? null;
});

export async function lireSalaire(id: number): Promise<number | null> {
  const { rows } = await db().query<{ salaire: number }>(
    `select salaire_brut_mensuel::float8 as salaire
       from public.collaborateurs where id_collaborateur = $1`,
    [id],
  );
  return rows[0]?.salaire ?? null;
}

/** Identifiant d'URL : entier PostgreSQL positif, sinon null. */
export function analyserId(brut: string): number | null {
  return /^[1-9]\d{0,8}$/.test(brut) ? Number(brut) : null;
}
