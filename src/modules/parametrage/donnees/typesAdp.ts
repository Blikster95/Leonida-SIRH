/**
 * Référentiels de l'Administration du personnel (migration 0035), partagés serveur / navigateur.
 * Aucune suppression : `actif = false` retire l'élément des menus de saisie de l'ADP, les fiches existantes le gardent.
 */

export const SOUS_ONGLETS_ADP = [
  { cle: "services", libelle: "Services" },
  { cle: "postes", libelle: "Postes" },
  { cle: "sites", libelle: "Sites" },
  { cle: "documents", libelle: "Types de documents" },
  { cle: "tickets", libelle: "Catégories de tickets" },
  { cle: "protection", libelle: "Mutuelle & Prévoyance" },
] as const;
export type SousOngletAdp = (typeof SOUS_ONGLETS_ADP)[number]["cle"];

/** Référentiels modifiables (clé envoyée par les formulaires). */
export const REFERENTIELS = [
  "services",
  "postes",
  "sites",
  "documents",
  "tickets",
  "mutuelle",
  "prevoyance",
  "motifs",
] as const;
export type Referentiel = (typeof REFERENTIELS)[number];

export const TYPES_MOTIF = {
  DISPENSE: "Dispense d'adhésion",
  MODIFICATION: "Modification",
  RESILIATION: "Résiliation",
} as const;
export type TypeMotif = keyof typeof TYPES_MOTIF;

/**
 * Élément d'un référentiel, quel qu'il soit : `cle` est le code (ou l'identifiant des postes et sites),
 * `details` les champs propres au référentiel.
 */
export type Element = {
  cle: string;
  libelle: string;
  actif: boolean;
  /** Code technique affiché (services, référentiels à code) ; absent pour les postes et sites. */
  code?: string;
  /** Postes : service de rattachement. */
  codeService?: string;
  /** Sites : ville / adresse courte. */
  adresse?: string | null;
  /** Types de documents. */
  obligatoire?: boolean;
  /** Régimes de mutuelle. */
  avecOption?: boolean;
  avecFamille?: boolean;
  /** Motifs de protection sociale. */
  type?: TypeMotif;
  /** Nombre de fiches qui utilisent l'élément (information avant désactivation). */
  utilisations: number;
};

export type DonneesAdp = Record<Referentiel, Element[]>;

/** Code technique généré depuis un libellé : « Prime d'été » → « PRIME_D_ETE ». */
export function codeDepuis(libelle: string, max = 40): string {
  const c = libelle
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, max)
    .replace(/_+$/, "");
  return c.length >= 2 ? c : `${c}_X`.slice(0, max);
}

/**
 * Clé de comparaison des libellés et codes : sans casse, sans accents, espaces superflus retirés
 * (« Ressources  Humaines » = « ressources humaines » = « Ressources humaînes »).
 */
export const cleComparaison = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Élément du référentiel (hors `sauf`, l'élément en cours de modification) qui porte déjà ce libellé. */
export const libelleEnDoublon = (elements: Element[], libelle: string, sauf?: string) => {
  const c = cleComparaison(libelle);
  return c ? elements.find((e) => e.cle !== sauf && cleComparaison(e.libelle) === c) : undefined;
};

/** Code du service dont les droits d'accès dépendent (service RH) : non modifiable. */
export const CODE_SERVICE_PROTEGE = "RH";

/** Code d'un service (repris dans la table des salariés, les contrats et le recrutement). */
export const CODE_SERVICE = /^[A-Z0-9_]{2,20}$/;

export const LONGUEURS: Record<Referentiel, number> = {
  services: 80,
  postes: 120,
  sites: 120,
  documents: 120,
  tickets: 80,
  mutuelle: 120,
  prevoyance: 120,
  motifs: 120,
};
