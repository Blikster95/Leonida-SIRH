/** Protection sociale (mutuelle et prévoyance) : listes de choix, contrôles et libellés partagés écran / serveur. */

import { estDateIso } from "./reglesDossier";
import { codeAutorise, libelleDe, proposes, type Choix, type RegimeMutuelle } from "./reglesReferentiels";

export const ADHESIONS = { ADHERENT: "Adhérent", NON_ADHERENT: "Non adhérent" } as const;
export const OPTIONS_MUTUELLE = { OPTION_1: "Option 1", OPTION_2: "Option 2" } as const;

/**
 * Régimes de mutuelle et de prévoyance, motifs de dispense : référentiels de Paramétrage > Mutuelle & Prévoyance
 * (migration 0035). « Avec option » et « avec famille » sont portés par le régime de mutuelle.
 */
export type RefsProtection = { mutuelle: RegimeMutuelle[]; prevoyance: Choix[]; motifsDispense: Choix[] };

export const avecOption = (contrat: string, r: RefsProtection) => Boolean(r.mutuelle.find((m) => m.code === contrat)?.avec_option);
export const avecFamille = (contrat: string, r: RefsProtection) => Boolean(r.mutuelle.find((m) => m.code === contrat)?.avec_famille);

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

const PAR_DEFAUT: ParametresProtection = {
  mutuelle: "ADHERENT",
  motif_dispense: "",
  contrat_mutuelle: "STANDARD",
  option_mutuelle: "",
  prevoyance: "ADHERENT",
  formule_prevoyance: "STANDARD",
  ayants_droit: [],
};

/** Paramètres d'une première période : premiers régimes actifs du Paramétrage. */
export const parDefaut = (r: RefsProtection): ParametresProtection => ({
  ...PAR_DEFAUT,
  contrat_mutuelle: proposes(r.mutuelle)[0]?.code ?? "",
  formule_prevoyance: proposes(r.prevoyance)[0]?.code ?? "",
});

export type Erreurs = Partial<Record<keyof ValeursProtection, string>>;
export type ResultatProtection =
  | { ok: true; message: string; periodes: PeriodeProtection[]; selection: number | null }
  | { ok: false; erreur: string; champs?: Erreurs };

/** Vide les champs masqués par les choix (motif si adhérent, option hors contrat « avec option »…). */
export function normaliserProtection(v: ValeursProtection, r: RefsProtection): ValeursProtection {
  const adherent = v.mutuelle === "ADHERENT";
  const contrat = adherent ? v.contrat_mutuelle : "";
  return {
    date_debut: v.date_debut,
    date_fin: v.date_fin,
    mutuelle: v.mutuelle,
    motif_dispense: adherent ? "" : v.motif_dispense,
    contrat_mutuelle: contrat,
    option_mutuelle: avecOption(contrat, r) ? v.option_mutuelle : "",
    prevoyance: v.prevoyance,
    formule_prevoyance: v.prevoyance === "ADHERENT" ? v.formule_prevoyance : "",
    ayants_droit: avecFamille(contrat, r) ? [...new Set(v.ayants_droit.filter(Boolean))] : [],
  };
}

const fr = (iso: string) => iso.split("-").reverse().join("/");

/**
 * Erreurs par champ, sur des valeurs normalisées (objet vide = période valide). Régimes et motifs : actifs dans le
 * Paramétrage, ou inchangés par rapport à la période enregistrée `actuelle` (désactivés depuis).
 */
export function erreursProtection(
  v: ValeursProtection,
  r: RefsProtection,
  actuelle?: Pick<ValeursProtection, "motif_dispense" | "contrat_mutuelle" | "formule_prevoyance"> | null,
): Erreurs {
  const e: Erreurs = {};
  if (!v.date_debut || !estDateIso(v.date_debut) || v.date_debut < "1900-01-01") e.date_debut = "La date d'effet est obligatoire.";
  if (v.date_fin && (!estDateIso(v.date_fin) || v.date_fin < "1900-01-01")) e.date_fin = "Date de fin invalide.";
  else if (v.date_fin && !e.date_debut && v.date_fin < v.date_debut) e.date_fin = "La date de fin ne peut pas précéder la date d'effet.";
  if (!(v.mutuelle in ADHESIONS)) e.mutuelle = "Choisissez Adhérent ou Non adhérent.";
  else if (v.mutuelle === "NON_ADHERENT" && !codeAutorise(r.motifsDispense, v.motif_dispense, actuelle?.motif_dispense))
    e.motif_dispense = "Choisissez le motif de non-adhésion.";
  else if (v.mutuelle === "ADHERENT" && !codeAutorise(r.mutuelle, v.contrat_mutuelle, actuelle?.contrat_mutuelle))
    e.contrat_mutuelle = "Choisissez le contrat mutuelle.";
  else if (avecOption(v.contrat_mutuelle, r) && !(v.option_mutuelle in OPTIONS_MUTUELLE)) e.option_mutuelle = "Choisissez l'option.";
  if (!(v.prevoyance in ADHESIONS)) e.prevoyance = "Choisissez Adhérent ou Non adhérent.";
  else if (v.prevoyance === "ADHERENT" && !codeAutorise(r.prevoyance, v.formule_prevoyance, actuelle?.formule_prevoyance))
    e.formule_prevoyance = "Choisissez la formule.";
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
export function resumeMutuelle(
  v: Pick<ValeursProtection, "mutuelle" | "motif_dispense" | "contrat_mutuelle" | "option_mutuelle">,
  r: RefsProtection,
): string {
  if (v.mutuelle !== "ADHERENT") return v.motif_dispense ? `Non adhérent (${libelleDe(r.motifsDispense, v.motif_dispense)})` : "Non adhérent";
  const option = v.option_mutuelle ? ` (${lib(OPTIONS_MUTUELLE, v.option_mutuelle)})` : "";
  return `Adhérent — ${libelleDe(r.mutuelle, v.contrat_mutuelle)}${option}`;
}

export function resumePrevoyance(v: Pick<ValeursProtection, "prevoyance" | "formule_prevoyance">, r: RefsProtection): string {
  return v.prevoyance === "ADHERENT" ? `Adhérent — ${libelleDe(r.prevoyance, v.formule_prevoyance)}` : "Non adhérent";
}

/** Veille d'une date ISO. */
export function veille(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
