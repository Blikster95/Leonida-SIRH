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

/** Période d'adhésion groupée : dates + état complet des deux couvertures (chaîne vide = non renseigné). */
export type ValeursProtection = {
  date_debut: string;
  date_fin: string;
  mutuelle: string;
  motif_dispense: string;
  contrat_mutuelle: string;
  option_mutuelle: string;
  prevoyance: string;
  formule_prevoyance: string;
  ayants_droit: AyantDroit[];
};

export type PeriodeProtection = ValeursProtection & { id: number };

/** Paramètres copiables d'une période vers une autre (tout sauf les dates). */
export type ParametresProtection = Omit<ValeursProtection, "date_debut" | "date_fin">;

export const PAR_DEFAUT: ParametresProtection = {
  mutuelle: "ADHERENT",
  motif_dispense: "",
  contrat_mutuelle: "STANDARD",
  option_mutuelle: "",
  prevoyance: "ADHERENT",
  formule_prevoyance: "STANDARD",
  ayants_droit: [],
};

export type Erreurs = Partial<Record<keyof ValeursProtection, string>>;
export type ResultatProtection =
  | { ok: true; message: string; periodes: PeriodeProtection[]; selection: number | null }
  | { ok: false; erreur: string; champs?: Erreurs };

/** Vide les champs masqués par les choix (motif si adhérent, option hors contrat « avec option »…). */
export function normaliserProtection(v: ValeursProtection): ValeursProtection {
  const adherent = v.mutuelle === "ADHERENT";
  const contrat = adherent ? v.contrat_mutuelle : "";
  return {
    date_debut: v.date_debut,
    date_fin: v.date_fin,
    mutuelle: v.mutuelle,
    motif_dispense: adherent ? "" : v.motif_dispense,
    contrat_mutuelle: contrat,
    option_mutuelle: avecOption(contrat) ? v.option_mutuelle : "",
    prevoyance: v.prevoyance,
    formule_prevoyance: v.prevoyance === "ADHERENT" ? v.formule_prevoyance : "",
    ayants_droit: avecFamille(contrat) ? [...new Set(v.ayants_droit.filter(Boolean))] : [],
  };
}

const fr = (iso: string) => iso.split("-").reverse().join("/");

/** Erreurs par champ, sur des valeurs normalisées (objet vide = période valide). */
export function erreursProtection(v: ValeursProtection): Erreurs {
  const e: Erreurs = {};
  if (!v.date_debut || !estDateIso(v.date_debut) || v.date_debut < "1900-01-01") e.date_debut = "La date d'effet est obligatoire.";
  if (v.date_fin && (!estDateIso(v.date_fin) || v.date_fin < "1900-01-01")) e.date_fin = "Date de fin invalide.";
  else if (v.date_fin && !e.date_debut && v.date_fin < v.date_debut) e.date_fin = "La date de fin ne peut pas précéder la date d'effet.";
  if (!(v.mutuelle in ADHESIONS)) e.mutuelle = "Choisissez Adhérent ou Non adhérent.";
  else if (v.mutuelle === "NON_ADHERENT" && !(v.motif_dispense in MOTIFS_DISPENSE)) e.motif_dispense = "Choisissez le motif de non-adhésion.";
  else if (v.mutuelle === "ADHERENT" && !(v.contrat_mutuelle in CONTRATS_MUTUELLE)) e.contrat_mutuelle = "Choisissez le contrat mutuelle.";
  else if (avecOption(v.contrat_mutuelle) && !(v.option_mutuelle in OPTIONS_MUTUELLE)) e.option_mutuelle = "Choisissez l'option.";
  if (!(v.prevoyance in ADHESIONS)) e.prevoyance = "Choisissez Adhérent ou Non adhérent.";
  else if (v.prevoyance === "ADHERENT" && !(v.formule_prevoyance in FORMULES_PREVOYANCE)) e.formule_prevoyance = "Choisissez la formule.";
  if (v.ayants_droit.some((a) => a !== CONJOINT && !/^P\d+$/.test(a))) e.ayants_droit = "Ayant droit invalide.";
  return e;
}

/**
 * Création d'une période : la période précédente (la dernière qui commence avant la nouvelle date d'effet) est
 * close la veille si elle est encore ouverte ou se termine après. Renvoie son id et sa nouvelle date de fin, ou null.
 */
export function clotureAuto(periodes: Pick<PeriodeProtection, "id" | "date_debut" | "date_fin">[], debut: string): { id: number; date_fin: string } | null {
  const precedente = periodes.filter((p) => p.date_debut < debut).at(-1);
  if (!precedente || (precedente.date_fin && precedente.date_fin < debut)) return null;
  return { id: precedente.id, date_fin: veille(debut) };
}

/** Chevauchement avec une autre période (message), ou null. `periodes` : état après la clôture automatique. */
export function chevauchement(periodes: Pick<PeriodeProtection, "id" | "date_debut" | "date_fin">[], v: Pick<ValeursProtection, "date_debut" | "date_fin">, idExclu: number | null): string | null {
  const fin = v.date_fin || "9999-12-31";
  const autre = periodes.find((p) => p.id !== idExclu && p.date_debut <= fin && (p.date_fin || "9999-12-31") >= v.date_debut);
  if (!autre) return null;
  return `Cette période chevauche celle du ${fr(autre.date_debut)}${autre.date_fin ? ` au ${fr(autre.date_fin)}` : " (sans date de fin)"} : ajustez les dates.`;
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
