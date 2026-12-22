import { redirect } from "next/navigation";
import { exigerUtilisateur, type Utilisateur } from "@/core/auth/session";

/** Brique réservée au service RH et à RH_ADMIN ; tout autre profil est renvoyé vers l'accueil. */
export async function exigerAccesVueGlobale(): Promise<Utilisateur> {
  const u = await exigerUtilisateur();
  if (u.role !== "RH_ADMIN" && u.code_service !== "RH") redirect("/accueil");
  return u;
}
