import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/core/db";
import { exigerUtilisateur, PRESENT, type Utilisateur } from "@/core/auth/session";

/*
 * Contrôle d'accès par rôle du module GTA, relu en base à chaque requête (jamais fourni par le navigateur) :
 *   - Collaborateur : Espace Utilisateur seulement ;
 *   - Manager (profil MANAGER, ou au moins un subordonné présent rattaché via `id_manager`) :
 *     + Espace Expert, limité à ses subordonnés directs ;
 *   - RH / Admin (profil RH_ADMIN) : les 3 espaces, sur toute l'entreprise.
 */

export type AccesGta = {
  utilisateur: Utilisateur;
  expert: boolean;
  parametrage: boolean;
  /** Périmètre de l'Espace Expert : id du manager dont on voit les subordonnés, `null` = toute l'entreprise. */
  idManager: number | null;
};

export const lireAcces = cache(async (): Promise<AccesGta> => {
  const u = await exigerUtilisateur();
  if (u.role === "RH_ADMIN") return { utilisateur: u, expert: true, parametrage: true, idManager: null };
  let manager = u.role === "MANAGER";
  if (!manager) {
    const { rowCount } = await db().query(
      `select 1 from public.collaborateurs c where c.id_manager = $1 and ${PRESENT} limit 1`,
      [u.id],
    );
    manager = (rowCount ?? 0) > 0;
  }
  return { utilisateur: u, expert: manager, parametrage: false, idManager: u.id };
});

/** Espace Expert (Manager / RH) : sinon retour à l'Espace Utilisateur. */
export async function exigerExpert(): Promise<AccesGta> {
  const a = await lireAcces();
  return a.expert ? a : redirect("/gta");
}

/** Espace Paramétrage (RH / Admin) : sinon retour à l'Espace Utilisateur. */
export async function exigerParametrage(): Promise<Utilisateur> {
  const a = await lireAcces();
  return a.parametrage ? a.utilisateur : redirect("/gta");
}
