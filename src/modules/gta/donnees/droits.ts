import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/core/db";
import { exigerUtilisateur, EN_POSTE, type Utilisateur } from "@/core/auth/session";

/*
 * Contrôle d'accès par rôle du module GTA, relu en base à chaque requête (jamais fourni par le navigateur) :
 *   - Collaborateur : Espace Utilisateur seulement ;
 *   - Manager (profil MANAGER, ou au moins un subordonné présent rattaché via `id_manager`) :
 *     + Espace Expert, limité à ses subordonnés directs ;
 *   - RH / Admin (profil RH_ADMIN) : les mêmes espaces, sur toute l'entreprise. Le paramétrage de la GTA est dans le
 *     module Paramétrage (`/parametrage?onglet=gta`).
 */

export type AccesGta = {
  utilisateur: Utilisateur;
  expert: boolean;
  /** Périmètre de l'Espace Expert : id du manager dont on voit les subordonnés, `null` = toute l'entreprise. */
  idManager: number | null;
};

export const lireAcces = cache(async (): Promise<AccesGta> => {
  const u = await exigerUtilisateur();
  if (u.role === "RH_ADMIN") return { utilisateur: u, expert: true, idManager: null };
  let manager = u.role === "MANAGER";
  if (!manager) {
    const { rowCount } = await db().query(
      `select 1 from public.collaborateurs c where c.id_manager = $1 and ${EN_POSTE} limit 1`,
      [u.id],
    );
    manager = (rowCount ?? 0) > 0;
  }
  return { utilisateur: u, expert: manager, idManager: u.id };
});

/** Droits qui ouvrent des fiches d'utilisation à l'assistant, préfixés par le module. */
export const droitsFiches = async (): Promise<string[]> => ((await lireAcces()).expert ? ["gta:manager"] : []);

/** Espace Expert (Manager / RH) : sinon retour à l'Espace Utilisateur. */
export async function exigerExpert(): Promise<AccesGta> {
  const a = await lireAcces();
  return a.expert ? a : redirect("/gta");
}
