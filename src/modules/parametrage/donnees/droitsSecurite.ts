import "server-only";
import { redirect } from "next/navigation";
import { ACCUEIL, sessionCourante, type Session } from "@/core/auth/session";

/**
 * Onglet Cybersécurité : le VRAI compte connecté doit être RH_ADMIN, et le compte simulé aussi s'il y en a un.
 * Un administrateur qui teste un compte collaborateur ne voit donc pas le journal, comme ce collaborateur.
 */
export async function sessionSecurite(): Promise<Session | null> {
  const s = await sessionCourante();
  return s?.reel.role === "RH_ADMIN" && s.effectif.role === "RH_ADMIN" ? s : null;
}

export const exigerSecurite = async () => (await sessionSecurite()) ?? redirect(ACCUEIL);
