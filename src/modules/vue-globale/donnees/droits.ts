import { redirect } from "next/navigation";
import { exigerUtilisateur, utilisateurCourant, type Utilisateur } from "@/core/auth/session";
import { SERVICES_DIRECTION } from "@/core/navigation/menu";

type Profil = Pick<Utilisateur, "role" | "code_service">;

/** Service RH et RH_ADMIN : tous les onglets, dont l'import, l'export (salaires, IBAN, NIR) et le récapitulatif mensuel des variables. */
export const accesImportExport = (u: Profil) => u.role === "RH_ADMIN" || u.code_service === "RH";

/** Tableau de bord : les RH et les directeurs, c'est-à-dire les encadrants du service Direction. Un autre manager n'y a pas accès. */
export const accesTableauBord = (u: Profil) => accesImportExport(u) || (u.role === "MANAGER" && SERVICES_DIRECTION.includes(u.code_service));

/** Entrée dans la brique ; tout profil sans aucun onglet est renvoyé vers l'accueil. */
export async function exigerAccesVueGlobale(): Promise<Utilisateur> {
  const u = await exigerUtilisateur();
  if (!accesTableauBord(u)) redirect("/accueil");
  return u;
}

/** Droits pour l'assistant : un directeur ne se reconnaît ni à son rôle seul, ni à son service seul. */
export async function droitsFiches(): Promise<string[]> {
  return (await utilisateurTableauBord()) ? ["vue-globale:tableau"] : [];
}

/** Pour une Server Action : null si le compte n'a pas (ou plus) accès au tableau de bord. */
export async function utilisateurTableauBord(): Promise<Utilisateur | null> {
  const u = await utilisateurCourant();
  return u && accesTableauBord(u) ? u : null;
}

/** Pour une lecture ou une Server Action : null si le compte n'a pas (ou plus) accès au récapitulatif mensuel, fermé aux directeurs. */
export async function utilisateurRecapitulatif(): Promise<Utilisateur | null> {
  const u = await utilisateurCourant();
  return u && accesImportExport(u) ? u : null;
}
