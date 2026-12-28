import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/core/db";
import { exigerUtilisateur, EN_POSTE, type Utilisateur } from "@/core/auth/session";

/*
 * Contrôle d'accès par rôle du module GTA, relu en base à chaque requête (jamais fourni par le navigateur) :
 *   - Collaborateur : Espace Utilisateur seulement ;
 *   - Manager (profil MANAGER, ou au moins un subordonné présent rattaché via `id_manager`) :
 *     + Espace Manager, limité à ses subordonnés directs ;
 *   - RH / Admin (profil RH_ADMIN) : + Espace Manager (ses subordonnés directs, comme tout manager) et Espace Expert
 *     (« Backup RH » : le reste de l'entreprise). Le paramétrage de la GTA est dans le module Paramétrage
 *     (`/parametrage?onglet=gta`).
 */

export type AccesGta = {
  utilisateur: Utilisateur;
  /** Espace Manager ouvert. */
  manager: boolean;
  /** Espace Expert ouvert. */
  expert: boolean;
  /** Au moins un subordonné direct en poste. */
  equipe: boolean;
  /** Portée des actions (valider, refuser, régulariser…) : subordonnés directs de ce manager, `null` = toute l'entreprise (RH / Admin). */
  idManager: number | null;
};

export const lireAcces = cache(async (): Promise<AccesGta> => {
  const u = await exigerUtilisateur();
  const { rowCount } = await db().query(
    `select 1 from public.collaborateurs c where c.id_manager = $1 and ${EN_POSTE} limit 1`,
    [u.id],
  );
  const equipe = (rowCount ?? 0) > 0;
  const expert = u.role === "RH_ADMIN";
  return { utilisateur: u, manager: expert || equipe || u.role === "MANAGER", expert, equipe, idManager: expert ? null : u.id };
});

/** Droits qui ouvrent des fiches d'utilisation à l'assistant, préfixés par le module. */
export const droitsFiches = async (): Promise<string[]> => {
  const a = await lireAcces();
  return [...(a.manager ? ["gta:manager"] : []), ...(a.expert ? ["gta:expert"] : [])];
};

/** Actions des espaces Manager et Expert : sinon retour à l'Espace Utilisateur. Le périmètre à vérifier en base est `idManager`. */
export async function exigerEncadrant(): Promise<AccesGta> {
  const a = await lireAcces();
  return a.manager ? a : redirect("/gta");
}
