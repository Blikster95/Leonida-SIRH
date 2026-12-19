/**
 * Annulation partielle d'une demande validée : jours proposés, jours retirés et périodes restantes.
 * Fonctions pures, partagées par le navigateur (affichage) et le serveur (qui refait le calcul avant d'enregistrer).
 */
import { compterJoursOuvres, estOuvre, formaterDate, numeroJour, versIso, type Fermetures, type Periode } from "./calendrier";
import { formaterNombre } from "./types";

type Bornes = Omit<Periode, "type">;

/** Jour ouvré d'une demande ; `volume` : 1, ou 0,5 pour une demi-journée en bordure. */
export type JourDemande = { date: string; volume: number; moment: "matin" | "après-midi" | null };

/** Jours ouvrés couverts par une demande, dans l'ordre. */
export function joursDeLaDemande(p: Bornes, f: Fermetures): JourDemande[] {
  const debut = numeroJour(p.dateDebut);
  const fin = numeroJour(p.dateFin);
  if (debut === null || fin === null) return [];
  const jours: JourDemande[] = [];
  for (let n = debut; n <= fin; n++) {
    if (!estOuvre(n, f)) continue;
    const moment = n === debut && p.demiJourneeDebut === "APRES_MIDI" ? "après-midi" : n === fin && p.demiJourneeFin === "MATIN" ? "matin" : null;
    jours.push({ date: versIso(n), volume: moment ? 0.5 : 1, moment });
  }
  return jours;
}

/** Période conservée après une annulation partielle. */
export type PeriodeRestante = Bornes & { nbJoursOuvres: number };

/**
 * Retire des jours d'une demande. `nbDebite` : jours débités à la validation (`nb_jours_ouvres`).
 *   - `retires` : volume à recréditer, celui des seuls jours retirés ;
 *   - `restantes` : une période par suite de jours conservés. Les bornes de la demande sont gardées tant que son premier
 *     ou son dernier jour ouvré l'est ; ailleurs, la période commence et finit sur un jour conservé entier.
 * `retires` + somme des périodes = `nbDebite`, toujours : si un pont a été ajouté ou supprimé depuis la validation,
 * l'écart reste sur la dernière période, et une annulation ultérieure rend exactement ce qui a été débité.
 * Retourne null si un jour demandé n'est plus un jour ouvré de la demande.
 */
export function retirerJours(
  p: Bornes,
  nbDebite: number,
  dates: readonly string[],
  f: Fermetures,
): { retires: number; restantes: PeriodeRestante[] } | null {
  const jours = joursDeLaDemande(p, f);
  const cibles = new Set(dates);
  const retenus = jours.filter((j) => cibles.has(j.date));
  if (cibles.size === 0 || retenus.length !== cibles.size) return null;

  const suites: JourDemande[][] = [];
  jours.forEach((j, i) => {
    if (cibles.has(j.date)) return;
    if (i > 0 && !cibles.has(jours[i - 1].date)) suites[suites.length - 1].push(j);
    else suites.push([j]);
  });
  if (suites.length === 0) return { retires: nbDebite, restantes: [] };

  const retires = Math.min(nbDebite, retenus.reduce((s, j) => s + j.volume, 0));
  let reste = nbDebite - retires;
  const restantes = suites.map((s, i) => {
    const debutGarde = s[0] === jours[0];
    const finGardee = s[s.length - 1] === jours[jours.length - 1];
    const bornes: Bornes = {
      dateDebut: debutGarde ? p.dateDebut : s[0].date,
      demiJourneeDebut: debutGarde ? p.demiJourneeDebut : "JOURNEE",
      dateFin: finGardee ? p.dateFin : s[s.length - 1].date,
      demiJourneeFin: finGardee ? p.demiJourneeFin : "JOURNEE",
    };
    const nb = i === suites.length - 1 ? reste : Math.min(reste, compterJoursOuvres(bornes, f).jours);
    reste -= nb;
    return { ...bornes, nbJoursOuvres: nb };
  });
  return { retires, restantes };
}

const COURT: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" };

/** « mar. 22 déc., du lun. 28 déc. au mer. 30 déc. » : à partir de 3 jours qui se suivent, la suite est résumée. */
export function decrireJours(dates: readonly string[]): string {
  const suites: string[][] = [];
  for (const d of [...dates].sort()) {
    const s = suites[suites.length - 1];
    if (s && numeroJour(d)! - numeroJour(s[s.length - 1])! === 1) s.push(d);
    else suites.push([d]);
  }
  const jour = (d: string) => formaterDate(d, COURT);
  return suites.map((s) => (s.length >= 3 ? `du ${jour(s[0])} au ${jour(s[s.length - 1])}` : s.map(jour).join(", "))).join(", ");
}

/** « 1,5 jour », « 2 jours ». */
export const enJours = (n: number) => `${formaterNombre(n)} jour${n >= 2 ? "s" : ""}`;
