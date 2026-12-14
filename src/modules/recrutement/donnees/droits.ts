import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/core/db";
import { exigerUtilisateur, PRESENT, type Utilisateur } from "@/core/auth/session";
import { lireParametres } from "./parametres";
import { estManager } from "./perimetre";

/*
 * Droits du module Recrutement (EB § 3), relus en base à chaque requête :
 *   - tout salarié connecté : écran salarié (Cooptation) ;
 *   - profil recrutement : + écran production et bascule. Profil recrutement = profil RH_ADMIN,
 *     ou salarié listé dans `recrutement_equipe` ;
 *   - rôle dans l'équipe : RESPONSABLE (vision consolidée) ou CHARGE (portefeuille si `perimetre_charge`
 *     vaut PORTEFEUILLE). Un RH_ADMIN absent de `recrutement_equipe` est traité comme RESPONSABLE ;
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
  const { rows } = await db().query<{ role: "RESPONSABLE" | "CHARGE" | null; managerPoste: boolean }>(
    `select (select role from public.recrutement_equipe where id_collaborateur = $1) as role,
            exists (select 1 from public.recrutement_offres where id_manager = $1) as "managerPoste"`,
    [u.id],
  );
  const managerPoste = rows[0]?.managerPoste ?? false;
  const manager = await estManager(u.id, u.role);
  const role = rows[0]?.role ?? (u.role === "RH_ADMIN" ? "RESPONSABLE" : null);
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

/** Écran production : sinon retour à l'écran salarié (la bascule n'existe pas pour ce profil). */
export async function exigerProduction(): Promise<AccesRecrutement> {
  const a = await lireAcces();
  return a.production ? a : redirect("/recrutement");
}

/** Membres présents de l'équipe recrutement (destinataires des alertes « nouvelle cooptation »). */
export async function lireEquipe(): Promise<{ id: number; prenom: string; nom: string; role: "RESPONSABLE" | "CHARGE" }[]> {
  const { rows } = await db().query<{ id: number; prenom: string; nom: string; role: "RESPONSABLE" | "CHARGE" }>(
    `select c.id_collaborateur as id, c.prenom, c.nom, coalesce(e.role, 'RESPONSABLE') as role
       from public.collaborateurs c
       left join public.recrutement_equipe e using (id_collaborateur)
      where (c.profil_acces = 'RH_ADMIN' or e.id_collaborateur is not null) and ${PRESENT}
      order by c.nom, c.prenom`,
  );
  return rows;
}
