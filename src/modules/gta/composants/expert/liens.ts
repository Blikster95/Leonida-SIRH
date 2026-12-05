/** Rubriques et liens de l'Espace Expert (partagés serveur et navigateur). */

export const VUES = [
  { cle: "validation", libelle: "Validations" },
  { cle: "planning", libelle: "Planning d'équipe" },
  { cle: "variables", libelle: "Variables & soldes" },
] as const;
export type Vue = (typeof VUES)[number]["cle"];

export type Filtres = { mois: string; service: string | null };

/** « /gta?onglet=expert&vue=planning&mois=2026-12&service=IT » */
export function lienExpert(vue: Vue, f: Partial<Filtres> = {}): string {
  const q = new URLSearchParams({ onglet: "expert" });
  if (vue !== "validation") q.set("vue", vue);
  if (vue !== "validation" && f.mois) q.set("mois", f.mois);
  if (vue !== "validation" && f.service) q.set("service", f.service);
  return `/gta?${q}`;
}
