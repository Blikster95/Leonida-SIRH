import "server-only";
import { redirect } from "next/navigation";
import { ACCUEIL, exigerUtilisateur, type Utilisateur } from "@/core/auth/session";

/**
 * Module Paramétrage réservé aux RH / Admin : rôle relu en base à chaque requête (`exigerUtilisateur`).
 * Tout autre profil est renvoyé vers l'accueil, pour la page comme pour chaque action.
 */
export async function exigerRhAdmin(): Promise<Utilisateur> {
  const u = await exigerUtilisateur();
  return u.role === "RH_ADMIN" ? u : redirect(ACCUEIL);
}
