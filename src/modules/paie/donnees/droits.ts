import "server-only";
import { redirect } from "next/navigation";
import { BookOpenText, ChartColumn, FileCode2, SquarePen } from "lucide-react";
import { exigerUtilisateur, type Utilisateur } from "@/core/auth/session";

/** Onglets du module, dans l'ordre. Le premier autorisé est la page d'accueil du profil. */
const ONGLETS = [
  { cle: "preparation", libelle: "Préparation & Variables", icone: SquarePen, rh: true },
  { cle: "bulletins", libelle: "Mes bulletins", icone: BookOpenText, rh: false },
  { cle: "masse-salariale", libelle: "Masse salariale", icone: ChartColumn, rh: true },
  { cle: "dsn", libelle: "DSN", icone: FileCode2, rh: true },
] as const;
export type CleOnglet = (typeof ONGLETS)[number]["cle"];

/** Rôle relu en base à chaque requête : « Mes bulletins » pour tous, le reste pour les RH / Admin. */
export const ongletsPour = (u: Utilisateur) =>
  ONGLETS.filter((o) => !o.rh || u.role === "RH_ADMIN").map(({ cle, libelle, icone }, i) => ({
    cle,
    libelle,
    icone,
    href: i === 0 ? "/paie" : `/paie?onglet=${cle}`,
  }));

/** Préparation de la paie : à appeler dans chaque lecture et chaque action réservées aux RH / Admin. */
export async function exigerRhAdmin(): Promise<Utilisateur> {
  const u = await exigerUtilisateur();
  return u.role === "RH_ADMIN" ? u : redirect("/paie");
}
