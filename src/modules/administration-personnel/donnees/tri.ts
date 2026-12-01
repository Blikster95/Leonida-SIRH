import type { CollaborateurResume } from "./types";

export const TRIS = {
  defaut: "Par défaut",
  nom_asc: "Nom (A → Z)",
  nom_desc: "Nom (Z → A)",
  entree_asc: "Date d’entrée (plus ancienne d’abord)",
  entree_desc: "Date d’entrée (plus récente d’abord)",
  sortie_desc: "Date de sortie (plus récente d’abord)",
  sortie_asc: "Date de sortie (plus ancienne d’abord)",
} as const;
export type Tri = keyof typeof TRIS;

type C = CollaborateurResume;
const nom = (a: C, b: C) =>
  a.nom.localeCompare(b.nom, "fr") || a.prenom.localeCompare(b.prenom, "fr") || a.id_collaborateur - b.id_collaborateur;
// Dates ISO : l'ordre alphabétique est l'ordre chronologique.
const texte = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const entree = (a: C, b: C) => texte(a.date_embauche, b.date_embauche);
const sorti = (c: C) => Number(c.date_fin_contrat !== null);
const sortie = (a: C, b: C) => texte(a.date_fin_contrat ?? "", b.date_fin_contrat ?? "");

/** À égalité, départage par nom. Les tris par sortie placent les salariés sortis en tête. */
const COMPARATEURS: Record<Tri, (a: C, b: C) => number> = {
  defaut: (a, b) => sorti(a) - sorti(b) || entree(a, b) || nom(a, b),
  nom_asc: nom,
  nom_desc: (a, b) => nom(b, a),
  entree_asc: (a, b) => entree(a, b) || nom(a, b),
  entree_desc: (a, b) => entree(b, a) || nom(a, b),
  sortie_desc: (a, b) => sorti(b) - sorti(a) || sortie(b, a) || nom(a, b),
  sortie_asc: (a, b) => sorti(b) - sorti(a) || sortie(a, b) || nom(a, b),
};

export const trier = (liste: C[], tri: Tri) => [...liste].sort(COMPARATEURS[tri]);
