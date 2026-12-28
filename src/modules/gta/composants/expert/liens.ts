import type { Perimetre } from "../../donnees/types";

/** Rubriques et liens des espaces Manager et Expert (partagés serveur et navigateur). */

export const VUES = [
  { cle: "validation", libelle: "Validations" },
  { cle: "planning", libelle: "Planning d'équipe" },
  { cle: "variables", libelle: "Variables & soldes" },
] as const;
export type Vue = (typeof VUES)[number]["cle"];

/** Le récapitulatif des variables de toute l'entreprise est dans la Vue globale : l'Espace Expert ne garde que les soldes. */
export const libelleVue = (v: (typeof VUES)[number], espace: Espace): string => (v.cle === "variables" && espace === "expert" ? "Soldes & régularisations" : v.libelle);

/** `manager` : équipe directe du compte connecté ; `expert` : backup RH sur le reste de l'entreprise. */
export type Espace = "manager" | "expert";
export type ModePerimetre = Perimetre["mode"];

export const LIBELLES_PERIMETRE: Record<ModePerimetre, string> = {
  EQUIPE: "Mon équipe directe",
  HORS_EQUIPE: "Hors mon équipe",
  ENTREPRISE: "Toute l’entreprise",
};

export type Filtres = { mode: ModePerimetre; mois: string; service: string | null };

/**
 * « /gta?onglet=manager&vue=planning&mois=2026-12&service=IT ». L'espace se déduit du périmètre : équipe directe dans
 * l'Espace Manager ; dans l'Espace Expert, « hors mon équipe » (par défaut, omis) ou `perimetre=entreprise`.
 */
export function lienEspace(vue: Vue, f: Pick<Filtres, "mode"> & Partial<Filtres>): string {
  const q = new URLSearchParams({ onglet: f.mode === "EQUIPE" ? "manager" : "expert" });
  if (f.mode === "ENTREPRISE") q.set("perimetre", "entreprise");
  if (vue !== "validation") q.set("vue", vue);
  if (vue !== "validation" && f.mois) q.set("mois", f.mois);
  if (vue !== "validation" && f.service) q.set("service", f.service);
  return `/gta?${q}`;
}
