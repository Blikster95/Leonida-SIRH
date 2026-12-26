import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/core/db";
import { EN_POSTE, exigerUtilisateur, type Utilisateur } from "@/core/auth/session";
import type { DroitModule } from "@/core/navigation/commandes";
import { droitsVisite } from "./ecran";
import { lireParametres } from "./parametres";
import { estManager } from "./perimetre";

/*
 * Droits du module Recrutement (EB § 3), relus en base à chaque requête :
 *   - tout salarié connecté : écran salarié (Cooptation) ;
 *   - profil recrutement : espace de gestion (Cooptation, Pilotage recrutement). Réservé aux salariés PRÉSENTS
 *     listés dans `recrutement_equipe` (recette Lot 2 : matricules 1012 et 1004) ; le profil RH_ADMIN seul
 *     ne suffit pas ;
 *   - rôle dans l'équipe : RESPONSABLE ou CHARGE. Les deux ont les mêmes droits de suivi et d'édition ; seul le
 *     paramètre `perimetre_charge` = PORTEFEUILLE limite un chargé à son portefeuille ;
 *   - Lot 2 : manager (collaborateurs rattachés) : onglets Besoin et Mon équipe, sur son périmètre hiérarchique.
 */

export type AccesRecrutement = {
  utilisateur: Utilisateur;
  production: boolean;
  role: "RESPONSABLE" | "CHARGE" | null;
  /** Périmètre de l'écran production : `null` = toutes les offres, sinon id du chargé (son portefeuille). */
  idPortefeuille: number | null;
  /** Recette C-35 : manager d'au moins une offre (`id_manager`) ; il suit les cooptations de ses postes. */
  managerPoste: boolean;
  /** Lot 2 : manager (au moins un collaborateur rattaché ou profil MANAGER) : onglets Besoin et Mon équipe. */
  manager: boolean;
};

export const lireAcces = cache(async (): Promise<AccesRecrutement> => {
  const u = await exigerUtilisateur();
  const lireRole = db().query<{ role: "RESPONSABLE" | "CHARGE" | null; managerPoste: boolean }>(
    `select (select e.role from public.recrutement_equipe e join public.collaborateurs c using (id_collaborateur)
              where e.id_collaborateur = $1 and ${EN_POSTE}) as role,
            exists (select 1 from public.recrutement_offres where id_manager = $1) as "managerPoste"`,
    [u.id],
  );
  const [{ rows }, manager] = await Promise.all([lireRole, estManager(u.id, u.role)]);
  const managerPoste = rows[0]?.managerPoste ?? false;
  const role = rows[0]?.role ?? null;
  if (!role) return { utilisateur: u, production: false, role: null, idPortefeuille: null, managerPoste, manager };
  const { perimetreCharge } = await lireParametres();
  return {
    utilisateur: u,
    production: true,
    role,
    idPortefeuille: role === "CHARGE" && perimetreCharge === "PORTEFEUILLE" ? u.id : null,
    managerPoste,
    manager,
  };
});

/** Droits qui ouvrent des pages dans la recherche globale (Ctrl + K). */
export async function droitsRecherche(): Promise<DroitModule[]> {
  const a = await lireAcces();
  return [
    ...(a.production ? (["recrutement:equipe"] as const) : []),
    ...(a.manager ? (["recrutement:manager"] as const) : []),
    ...(a.managerPoste ? (["recrutement:managerPoste"] as const) : []),
  ];
}

/** Droits qui ouvrent des fiches d'utilisation à l'assistant, préfixés par le module. */
export const droitsFiches = async (): Promise<string[]> => droitsVisite(await lireAcces()).map((d) => `recrutement:${d}`);

/** Actions et écrans de gestion : réservés à l'équipe recrutement (sinon retour à l'accueil du module). */
export async function exigerProduction(): Promise<AccesRecrutement> {
  const a = await lireAcces();
  return a.production ? a : redirect("/recrutement");
}

/** Membres présents de l'équipe recrutement (destinataires des alertes RH du module). */
export async function lireEquipe(): Promise<{ id: number; prenom: string; nom: string; role: "RESPONSABLE" | "CHARGE" }[]> {
  const { rows } = await db().query<{ id: number; prenom: string; nom: string; role: "RESPONSABLE" | "CHARGE" }>(
    `select c.id_collaborateur as id, c.prenom, c.nom, e.role
       from public.recrutement_equipe e
       join public.collaborateurs c using (id_collaborateur)
      where ${EN_POSTE}
      order by c.nom, c.prenom`,
  );
  return rows;
}
