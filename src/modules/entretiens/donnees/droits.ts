import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { EN_POSTE, exigerUtilisateur, type Utilisateur } from "@/core/auth/session";
import { db } from "@/core/db";
import type { RoleDossier } from "./types";

/*
 * Droits du module, relus en base à chaque requête (jamais fournis par le navigateur) :
 *   - Collaborateur : « Mes entretiens » ;
 *   - Manager (profil MANAGER, ou au moins un subordonné présent via `id_manager`, même règle que la GTA) et évaluateur
 *     désigné d'au moins un dossier : + « Mon équipe », limité à ses subordonnés directs et à ses dossiers à évaluer ;
 *   - RH_ADMIN : + « Campagnes » et « 9-box & Talents », sur toute l'entreprise.
 */

/** La migration 0043 est appliquée ; mémorisé dès qu'elle est trouvée. */
let migre = false;
export async function entretiensMigres(): Promise<boolean> {
  if (migre) return true;
  const { rows } = await db().query<{ ok: boolean }>("select to_regclass('public.entretiens_dossiers') is not null as ok");
  migre = Boolean(rows[0]?.ok);
  return migre;
}

export type AccesEntretiens = { utilisateur: Utilisateur; equipe: boolean; campagnes: boolean };

export const lireAcces = cache(async (): Promise<AccesEntretiens> => {
  const u = await exigerUtilisateur();
  if (u.role === "RH_ADMIN") return { utilisateur: u, equipe: true, campagnes: true };
  if (u.role === "MANAGER") return { utilisateur: u, equipe: true, campagnes: false };
  const { rowCount } = await db().query(`select 1 from public.collaborateurs c where c.id_manager = $1 and ${EN_POSTE} limit 1`, [u.id]);
  if (rowCount) return { utilisateur: u, equipe: true, campagnes: false };
  if (!(await entretiensMigres())) return { utilisateur: u, equipe: false, campagnes: false };
  const { rowCount: dossiers } = await db().query("select 1 from public.entretiens_dossiers where id_manager_evaluateur = $1 limit 1", [u.id]);
  return { utilisateur: u, equipe: Boolean(dossiers), campagnes: false };
});

/** Droits qui ouvrent des fiches d'utilisation à l'assistant, préfixés par le module. */
export const droitsFiches = async (): Promise<string[]> => ((await lireAcces()).equipe ? ["entretiens:manager"] : []);

/** Campagnes, matrice 9-box et potentiels (RH_ADMIN) : tout autre profil est renvoyé vers ses entretiens. */
export async function exigerCampagnes(): Promise<Utilisateur> {
  const a = await lireAcces();
  return a.campagnes ? a.utilisateur : redirect("/entretiens");
}

/** Mon équipe (manager, RH_ADMIN) : tout autre profil est renvoyé vers ses entretiens. */
export async function exigerEquipe(): Promise<Utilisateur> {
  const a = await lireAcces();
  return a.equipe ? a.utilisateur : redirect("/entretiens");
}

/** Place de l'utilisateur dans un dossier, null s'il n'y a pas accès. Nul n'évalue son propre entretien. */
export function roleDossier(u: Utilisateur, d: { idCollaborateur: number; idEvaluateur: number | null }): RoleDossier | null {
  if (d.idCollaborateur === u.id) return "COLLABORATEUR";
  if (d.idEvaluateur === u.id) return "EVALUATEUR";
  return u.role === "RH_ADMIN" ? "LECTEUR" : null;
}
