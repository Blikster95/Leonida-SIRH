/** Types, bornes et libellés partagés (serveur et navigateur) de l'onglet « Entretiens & Performance ». */

export const SOUS_ONGLETS_ENTRETIENS = [
  { cle: "competences", libelle: "Compétences" },
  { cle: "echelles", libelle: "Échelles & libellés" },
  { cle: "matrice", libelle: "Matrice 9-box" },
  { cle: "parcours", libelle: "Parcours professionnel" },
] as const;
export type SousOngletEntretiens = (typeof SOUS_ONGLETS_ENTRETIENS)[number]["cle"];

/** Notes de l'échelle, dans l'ordre. */
export const NOTES = [1, 2, 3, 4, 5] as const;
export type Libelles = Record<string, string>;

export type Competence = { id: number; code: string; libelle: string; famille: string; actif: boolean; utilisations: number };

export type ParametresEntretiens = {
  echelleMax: number;
  mappingSur10: boolean;
  libellesNotes: Libelles;
  libellesEval: Libelles;
  seuils: { performance: { faible_max: number; moyen_max: number }; potentiel: Libelles };
  delaiInitialMois: number;
  delaiPeriodiqueAns: number;
  delaiEtatLieuxAns: number;
};

export type DonneesEntretiens = { parametres: ParametresEntretiens; competences: Competence[] };

export const BORNES_ENTRETIENS = {
  competence: { min: 2, max: 120 },
  famille: { min: 2, max: 80 },
  libelleNote: { min: 2, max: 40 },
  initialMois: { min: 1, max: 60 },
  periodiqueAns: { min: 1, max: 20 },
  etatLieuxAns: { min: 1, max: 20 },
} as const;
