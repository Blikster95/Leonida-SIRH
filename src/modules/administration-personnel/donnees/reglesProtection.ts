/** Protection sociale (mutuelle et prévoyance) : listes de choix, contrôles et libellés partagés écran / serveur. */

import { estDateIso } from "./reglesDossier";

export const ADHESIONS = { ADHERENT: "Adhérent", NON_ADHERENT: "Non adhérent" } as const;
export const MOTIFS_DISPENSE = { AUTRE_COUVERTURE: "Autre couverture", TEMPS_PARTIEL: "Temps partiel", SUSPENDU: "Suspendu" } as const;
export const CONTRATS_MUTUELLE = {
  STANDARD: "Standard",
  STANDARD_OPTION: "Standard avec option",
  STANDARD_FAMILLE: "Standard avec famille",
  STANDARD_OPTION_FAMILLE: "Standard avec option et famille",
} as const;
export const OPTIONS_MUTUELLE = { OPTION_1: "Option 1", OPTION_2: "Option 2" } as const;
export const FORMULES_PREVOYANCE = { STANDARD: "Standard", AVANCE: "Avancé" } as const;

export const avecOption = (contrat: string) => contrat === "STANDARD_OPTION" || contrat === "STANDARD_OPTION_FAMILLE";
export const avecFamille = (contrat: string) => contrat === "STANDARD_FAMILLE" || contrat === "STANDARD_OPTION_FAMILLE";

/** Ayant droit : « CONJOINT » (conjoint du dossier personnel) ou « P<id> » (personne à charge). */
export type AyantDroit = string;
export const CONJOINT = "CONJOINT";

/** État complet des deux couvertures (chaîne vide = non renseigné). */
export type ValeursProtection = {
  date_debut: string;
  mutuelle: string;
  motif_dispense: string;
  contrat_mutuelle: string;
  option_mutuelle: string;
  prevoyance: string;
  formule_prevoyance: string;
  ayants_droit: AyantDroit[];
};

export type PeriodeProtection = ValeursProtection & { id: number; date_fin: string | null };

export const PAR_DEFAUT: Omit<ValeursProtection, "date_debut"> = {
  mutuelle: "ADHERENT",
  motif_dispense: "",
  contrat_mutuelle: "STANDARD",
  option_mutuelle: "",
  prevoyance: "ADHERENT",
  formule_prevoyance: "STANDARD",
  ayants_droit: [],
};

export type ResultatProtection = { ok: true; message: string; periodes: PeriodeProtection[] } | { ok: false; erreur: string; champs?: Erreurs };
export type Erreurs = Partial<Record<keyof ValeursProtection, string>>;

/** Vide les champs masqués par les choix (motif si adhérent, option hors contrat « avec option »…). */
export function normaliserProtection(v: ValeursProtection): ValeursProtection {
  const adherent = v.mutuelle === "ADHERENT";
  const contrat = adherent ? v.contrat_mutuelle : "";
  return {
    date_debut: v.date_debut,
    mutuelle: v.mutuelle,
    motif_dispense: adherent ? "" : v.motif_dispense,
    contrat_mutuelle: contrat,
    option_mutuelle: avecOption(contrat) ? v.option_mutuelle : "",
    prevoyance: v.prevoyance,
    formule_prevoyance: v.prevoyance === "ADHERENT" ? v.formule_prevoyance : "",
    ayants_droit: avecFamille(contrat) ? [...new Set(v.ayants_droit.filter(Boolean))] : [],
  };
}

/**
 * Erreurs par champ (valeurs normalisées). `debutMin` : début de la période d'adhésion en cours (une nouvelle date
 * d'effet ne peut pas la précéder) ou, sans période, date d'embauche.
 */
export function erreursProtection(v: ValeursProtection, debutMin: string): Erreurs {
  const e: Erreurs = {};
  if (!v.date_debut || !estDateIso(v.date_debut)) e.date_debut = "La date d'effet est obligatoire.";
  else if (v.date_debut < debutMin) e.date_debut = `La date d'effet ne peut pas précéder le ${debutMin.split("-").reverse().join("/")}.`;
  if (!(v.mutuelle in ADHESIONS)) e.mutuelle = "Choisissez Adhérent ou Non adhérent.";
  else if (v.mutuelle === "NON_ADHERENT" && !(v.motif_dispense in MOTIFS_DISPENSE)) e.motif_dispense = "Choisissez le motif de non-adhésion.";
  else if (v.mutuelle === "ADHERENT" && !(v.contrat_mutuelle in CONTRATS_MUTUELLE)) e.contrat_mutuelle = "Choisissez le contrat mutuelle.";
  else if (avecOption(v.contrat_mutuelle) && !(v.option_mutuelle in OPTIONS_MUTUELLE)) e.option_mutuelle = "Choisissez l'option.";
  if (!(v.prevoyance in ADHESIONS)) e.prevoyance = "Choisissez Adhérent ou Non adhérent.";
  else if (v.prevoyance === "ADHERENT" && !(v.formule_prevoyance in FORMULES_PREVOYANCE)) e.formule_prevoyance = "Choisissez la formule.";
  if (v.ayants_droit.some((a) => a !== CONJOINT && !/^P\d+$/.test(a))) e.ayants_droit = "Ayant droit invalide.";
  return e;
}

const lib = <T extends Record<string, string>>(liste: T, k: string) => (k in liste ? liste[k as keyof T] : k);

/** Résumé lisible, ex. « Adhérent — Standard avec option (Option 1) » ou « Non adhérent (Autre couverture) ». */
export function resumeMutuelle(v: Pick<ValeursProtection, "mutuelle" | "motif_dispense" | "contrat_mutuelle" | "option_mutuelle">): string {
  if (v.mutuelle !== "ADHERENT") return v.motif_dispense ? `Non adhérent (${lib(MOTIFS_DISPENSE, v.motif_dispense)})` : "Non adhérent";
  const option = v.option_mutuelle ? ` (${lib(OPTIONS_MUTUELLE, v.option_mutuelle)})` : "";
  return `Adhérent — ${lib(CONTRATS_MUTUELLE, v.contrat_mutuelle)}${option}`;
}

export function resumePrevoyance(v: Pick<ValeursProtection, "prevoyance" | "formule_prevoyance">): string {
  return v.prevoyance === "ADHERENT" ? `Adhérent — ${lib(FORMULES_PREVOYANCE, v.formule_prevoyance)}` : "Non adhérent";
}

/** Veille d'une date ISO. */
export function veille(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
