import { redirect } from "next/navigation";
import { exigerUtilisateur, type Utilisateur } from "@/core/auth/session";

/** Brique réservée au service RH et à RH_ADMIN (même règle que la gestion des dossiers de l'ADP). */
export const accesCommunication = (u: Pick<Utilisateur, "role" | "code_service">) => u.role === "RH_ADMIN" || u.code_service === "RH";

/** Tout autre profil est renvoyé vers l'accueil. */
export async function exigerAccesCommunication(): Promise<Utilisateur> {
  const u = await exigerUtilisateur();
  if (!accesCommunication(u)) redirect("/accueil");
  return u;
}
