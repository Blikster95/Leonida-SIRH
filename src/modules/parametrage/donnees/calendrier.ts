/**
 * Fériés légaux et calcul annuel des JDR affichés dans Paramétrage > GTA. Fonctions pures.
 * Mêmes règles que `src/modules/gta/donnees/calendrier.ts` et `reglesRepos.ts` (`detailJdr`), qui font foi pour les
 * compteurs : un module n'importe pas un autre module. Toute évolution de la formule se fait des deux côtés.
 */

const JOUR_MS = 86_400_000;

/** « 2026-12-25 » -> numéro de jour depuis le 1er janvier 1970, ou null si la date n'existe pas. */
export function numeroJour(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const t = Date.parse(`${iso}T00:00:00Z`);
  return Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== iso ? null : t / JOUR_MS;
}

/** 1er janvier 1970 : un jeudi. */
export const estWeekEnd = (n: number) => [0, 6].includes((n + 4) % 7);

export const formaterDate = (iso: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
  new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/** Dimanche de Pâques (algorithme grégorien anonyme), en numéro de jour. */
function paques(annee: number): number {
  const a = annee % 19;
  const b = Math.floor(annee / 100);
  const c = annee % 100;
  const g = Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3);
  const h = (19 * a + b - Math.floor(b / 4) - g + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const x = h + l - 7 * m + 114;
  return Date.UTC(annee, Math.floor(x / 31) - 1, (x % 31) + 1) / JOUR_MS;
}

/** Les 11 jours fériés légaux de France métropolitaine : numéro de jour -> libellé. */
export function joursFeries(annee: number): Map<number, string> {
  const fixe = (mois: number, jour: number) => Date.UTC(annee, mois - 1, jour) / JOUR_MS;
  const p = paques(annee);
  return new Map([
    [fixe(1, 1), "Jour de l'an"],
    [p + 1, "Lundi de Pâques"],
    [fixe(5, 1), "Fête du Travail"],
    [fixe(5, 8), "Victoire 1945"],
    [p + 39, "Ascension"],
    [p + 50, "Lundi de Pentecôte"],
    [fixe(7, 14), "Fête nationale"],
    [fixe(8, 15), "Assomption"],
    [fixe(11, 1), "Toussaint"],
    [fixe(11, 11), "Armistice 1918"],
    [fixe(12, 25), "Noël"],
  ]);
}

/** Congés payés déduits du calcul des JDR : 5 semaines, en jours ouvrés. */
const CP_OUVRES = 25;

/** Base du calcul des JDR d'une année : tout sauf le forfait annuel, propre à chaque cycle. */
export type BaseJdr = { annee: number; calendaires: number; weekEnds: number; feriesOuvres: number; cp: number };

export function baseJdr(annee: number, feriesOuvres: number): BaseJdr {
  const debut = Date.UTC(annee, 0, 1) / JOUR_MS;
  const calendaires = Date.UTC(annee + 1, 0, 1) / JOUR_MS - debut;
  let weekEnds = 0;
  for (let n = debut; n < debut + calendaires; n++) if (estWeekEnd(n)) weekEnds++;
  return { annee, calendaires, weekEnds, feriesOuvres, cp: CP_OUVRES };
}

/** JDR = jours calendaires − week-ends − fériés ouvrés − CP − forfait annuel, au moins 0. */
export const totalJdr = (b: BaseJdr, forfait: number) => Math.max(0, b.calendaires - b.weekEnds - b.feriesOuvres - b.cp - forfait);
