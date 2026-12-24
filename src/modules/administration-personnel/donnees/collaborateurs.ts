import "server-only";
import { cache } from "react";
import { exigerUtilisateur } from "@/core/auth/session";
import { db } from "@/core/db";
import { salarieConserve } from "@/core/securite";
import type { CollaborateurResume, Dossier } from "./types";

/**
 * Règle d'accès unique, appliquée DANS chaque requête SQL ($1 = rôle, $2 = id connecté) :
 * RH_ADMIN : tous ; MANAGER : soi et ses subordonnés directs ; COLLABORATEUR : soi.
 * Rôle et id viennent toujours de la session serveur, jamais d'un paramètre.
 * Un dossier arrivé au terme de sa conservation (3 ans après la sortie) n'est visible de personne.
 */
const visible = (alias: "c" | "m") =>
  `($1::text = 'RH_ADMIN' or ${alias}.id_collaborateur = $2::int
    or ($1::text = 'MANAGER' and ${alias}.id_manager = $2::int)) and ${salarieConserve(alias)}`;

export async function listerCollaborateurs(): Promise<CollaborateurResume[]> {
  const u = await exigerUtilisateur();
  if (u.role !== "RH_ADMIN" && u.role !== "MANAGER") return [];
  const { rows } = await db().query<CollaborateurResume>(
    `select c.id_collaborateur, c.nom, c.prenom, c.email, c.type_contrat, c.code_service,
            c.intitule_poste, c.date_embauche::text, c.date_fin_contrat::text
       from public.collaborateurs c where ${visible("c")} order by c.nom, c.prenom`,
    [u.role, u.id],
  );
  return rows;
}

/** null si le dossier n'existe pas OU n'est pas autorisé : les deux cas sont indiscernables. */
export const lireDossier = cache(async (id: number): Promise<Dossier | null> => {
  const u = await exigerUtilisateur();
  const { rows } = await db().query<Dossier>(
    `select c.id_collaborateur, c.nom, c.prenom, c.email, c.type_contrat, c.code_service,
            c.intitule_poste, c.niveau_classification, c.profil_acces, c.niveau_formation,
            c.competences_cles, c.id_manager,
            c.date_naissance::text, c.date_embauche::text, c.date_fin_contrat::text,
            coalesce(c.date_anciennete, c.date_embauche)::text as date_anciennete, c.statut_cadre, c.lieu_travail,
            c.taux_temps_travail::float8, c.solde_cp::float8, c.solde_rtt::float8,
            c.cycle_travail, g.libelle as cycle_libelle, g.rtt_annuels::float8 as cycle_rtt_annuels,
            m.nom as manager_nom, m.prenom as manager_prenom,
            coalesce(${visible("m")}, false) as manager_accessible
       from public.collaborateurs c
       left join public.collaborateurs m on m.id_collaborateur = c.id_manager and ${salarieConserve("m")}
       left join public.gta_cycles_travail g on g.code = c.cycle_travail
      where c.id_collaborateur = $3 and ${visible("c")}`,
    [u.role, u.id, id],
  );
  return rows[0] ?? null;
});

export async function lireSalaire(id: number): Promise<number | null> {
  const u = await exigerUtilisateur();
  const { rows } = await db().query<{ salaire: number }>(
    `select c.salaire_brut_mensuel::float8 as salaire
       from public.collaborateurs c where c.id_collaborateur = $3 and ${visible("c")}`,
    [u.role, u.id, id],
  );
  return rows[0]?.salaire ?? null;
}

/** Identifiant d'URL : entier PostgreSQL positif, sinon null. */
export function analyserId(brut: string): number | null {
  return /^[1-9]\d{0,8}$/.test(brut) ? Number(brut) : null;
}
