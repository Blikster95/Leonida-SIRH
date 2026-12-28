/** Récapitulatif mensuel des variables : mois, services et colonnes choisis, portés par l'adresse. Règles pures, partagées serveur / navigateur. */
import { VUE_GLOBALE } from "./filtres";

export const ONGLET_RECAPITULATIF = "recapitulatif";

/** `detail` : précision affichée au survol de la case. */
export type Colonne = { cle: string; libelle: string; unite: "j" | "h"; detail?: string };
/** Colonnes fixes, dans l'ordre du tableau et des exports ; celles des heures sup par taux s'y ajoutent d'après le Paramétrage. */
export const COLONNES = [
  { cle: "cp", libelle: "CP", unite: "j", detail: "Congés payés" },
  { cle: "rtt", libelle: "RTT / JDR", unite: "j" },
  { cle: "maladie", libelle: "Maladie", unite: "j" },
  { cle: "anr", libelle: "Abs. non rém.", unite: "j", detail: "Absences non rémunérées" },
  { cle: "autres", libelle: "Autres abs.", unite: "j", detail: "Autres motifs d'absence : événements familiaux, formation, CET…" },
  { cle: "totalAbsences", libelle: "Total abs.", unite: "j", detail: "Tous les motifs d'absence, même ceux dont la colonne n'est pas cochée ; hors télétravail" },
  { cle: "teletravail", libelle: "Télétravail", unite: "j" },
  { cle: "heuresSup", libelle: "HS total", unite: "h", detail: "Total des heures supplémentaires" },
] as const satisfies readonly Colonne[];

export type ParametresRecapitulatif = Partial<Record<"mois" | "services" | "colonnes", string | string[]>>;
export type Selection = { mois: string; services: string[]; colonnes: string[] };
export type Option = { valeur: string; libelle: string };

/** Aucune case cochée, à distinguer de l'absence de paramètre (toutes cochées). */
const AUCUN = "aucun";

export const estMois = (v: unknown): v is string => typeof v === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(v);

export function decalerMois(mois: string, delta: number): string {
  const [a, m] = mois.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

const MOIS = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
export const libelleMois = (mois: string) => MOIS.format(new Date(`${mois}-01T00:00:00Z`));

/**
 * Liste d'une adresse, dans l'ordre de `connus`. Absente : tout. Une valeur inconnue est écartée et signalée, sans jamais élargir le choix.
 */
export function lireListe(v: string | string[] | undefined, connus: readonly string[]): { valeurs: string[]; ignore: boolean } {
  if (v === undefined || v === "") return { valeurs: [...connus], ignore: false };
  if (typeof v !== "string") return { valeurs: [], ignore: true };
  if (v === AUCUN) return { valeurs: [], ignore: false };
  const demandees = v.split(",");
  return { valeurs: connus.filter((c) => demandees.includes(c)), ignore: demandees.some((d) => !connus.includes(d)) };
}

/** Inverse de `lireListe` : vide si tout est coché, donc paramètre omis. */
export const ecrireListe = (valeurs: readonly string[], toutes: readonly string[]) =>
  toutes.every((t) => valeurs.includes(t)) ? "" : valeurs.length ? valeurs.join(",") : AUCUN;

/** Paramètres d'une sélection ; une liste entièrement cochée est omise. */
export function versParametresRecapitulatif(s: Selection, services: readonly string[], colonnes: readonly string[]): Record<string, string> {
  const p = { mois: s.mois, services: ecrireListe(s.services, services), colonnes: ecrireListe(s.colonnes, colonnes) };
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== ""));
}

export const adresseRecapitulatif = (p: Record<string, string>) => `${VUE_GLOBALE}?${new URLSearchParams({ onglet: ONGLET_RECAPITULATIF, ...p })}`;
