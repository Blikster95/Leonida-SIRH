import type { HoraireCycle } from "./horaires";

/** Types, bornes et contrôles partagés (serveur et navigateur) du module Paramétrage. */

/**
 * Réponse d'une action de formulaire ; `jeton` distingue deux succès successifs. `champ` : nom du champ en faute,
 * pour afficher l'erreur sous ce champ (code ou libellé en doublon).
 */
export type EtatAction = { ok: true; message: string; jeton: number } | { ok: false; erreur: string; champ?: string } | null;

const NOMBRE = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
export const formaterNombre = (n: number) => NOMBRE.format(n);

/* ---------- Entreprise (public.parametrage_entreprise) ---------- */

export type Entreprise = {
  raisonSociale: string;
  formeJuridique: string;
  secteurActivite: string;
  codeNaf: string;
  conventionCollective: string;
  siren: string;
  siret: string;
  adresseSiege: string;
  codePostal: string;
  ville: string;
  effectifCiblePme: string;
};

/** Champs de la fiche, dans l'ordre d'affichage : clé, libellé, longueur maximale. */
export const CHAMPS_ENTREPRISE: { cle: keyof Entreprise; libelle: string; max: number }[] = [
  { cle: "raisonSociale", libelle: "Raison sociale", max: 120 },
  { cle: "formeJuridique", libelle: "Forme juridique", max: 120 },
  { cle: "secteurActivite", libelle: "Secteur d'activité", max: 160 },
  { cle: "codeNaf", libelle: "Code NAF", max: 160 },
  { cle: "conventionCollective", libelle: "Convention collective", max: 240 },
  { cle: "siren", libelle: "SIREN", max: 9 },
  { cle: "siret", libelle: "SIRET", max: 14 },
  { cle: "adresseSiege", libelle: "Adresse du siège", max: 200 },
  { cle: "codePostal", libelle: "Code postal", max: 10 },
  { cle: "ville", libelle: "Ville", max: 120 },
  { cle: "effectifCiblePme", libelle: "Typologie PME", max: 120 },
];

/** Contrôles de la fiche entreprise : liste des erreurs (vide si la fiche est valide). */
export function controlerEntreprise(e: Entreprise): string[] {
  const erreurs: string[] = [];
  for (const { cle, libelle, max } of CHAMPS_ENTREPRISE) {
    const v = e[cle];
    if (v.length === 0) erreurs.push(`${libelle} : champ obligatoire.`);
    else if (v.length > max) erreurs.push(`${libelle} : ${max} caractères au plus.`);
  }
  if (e.siren && !/^\d{9}$/.test(e.siren)) erreurs.push("Le SIREN compte exactement 9 chiffres.");
  if (e.siret && !/^\d{14}$/.test(e.siret)) erreurs.push("Le SIRET compte exactement 14 chiffres.");
  else if (e.siret && /^\d{9}$/.test(e.siren) && !e.siret.startsWith(e.siren))
    erreurs.push("Le SIRET doit commencer par les 9 chiffres du SIREN.");
  return erreurs;
}

/* ---------- Cycles de travail (public.gta_cycles_travail) ---------- */

export type CycleTravail = HoraireCycle & {
  id: number;
  code: string;
  libelle: string;
  heuresHebdo: number;
  rttAnnuels: number;
  forfaitJours: boolean;
  actif: boolean;
};

export const BORNES = {
  libelle: { min: 2, max: 80 },
  heuresHebdo: { min: 1, max: 48 },
  rttAnnuels: { min: 0, max: 60 },
} as const;

/** Code d'un cycle : majuscules, chiffres et « _ » (ex. « 35H », « FORFAIT_JOURS »). */
export const CODE_CYCLE = /^[A-Z0-9_]{2,30}$/;

/* ---------- Historique (public.parametrage_historique, migration 0036) ---------- */

export const SECTIONS_HISTORIQUE = [
  "Entreprise",
  "Cycles de travail",
  "Majorations heures sup",
  "Jours fériés & ponts",
  "Services",
  "Postes",
  "Sites",
  "Types de documents",
  "Catégories de tickets",
  "Mutuelle & Prévoyance",
  "Entretiens & Performance",
  "Documents",
] as const;
export type SectionHistorique = (typeof SECTIONS_HISTORIQUE)[number];

export const ACTIONS_HISTORIQUE = {
  AJOUT: "Ajout",
  MODIFICATION: "Modification",
  DESACTIVATION: "Désactivation",
  REACTIVATION: "Réactivation",
  SUPPRESSION: "Suppression",
} as const;
export type ActionHistorique = keyof typeof ACTIONS_HISTORIQUE;

export type LigneHistorique = {
  id: number;
  date: string;
  utilisateur: string;
  section: SectionHistorique;
  action: ActionHistorique;
  message: string;
};

/** Lignes du journal par page. */
export const PAR_PAGE_HISTORIQUE = 15;
