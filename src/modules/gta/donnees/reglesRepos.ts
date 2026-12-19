/**
 * Règles d'acquisition des RTT (cycles horaires avec RTT, ex. « 39H ») et des Jours de repos (JDR, forfait jours),
 * calculées à partir de l'historique des périodes de contrat ADP (`public.adp_periodes_contrat`, avenants compris).
 * Fonctions pures, sans base : `repos.ts` lit les périodes, appelle `calculerDroits` et écrit les tranches.
 *
 *   - RTT : acquisition mensuelle, créditée le 1er jour du mois suivant, au prorata des jours calendaires du mois
 *     passés sous un cycle à RTT (base 30, convention 30/360 : un mois entier compte 30 jours, le 31 est ignoré).
 *     Période de référence : l'année civile (1er janvier → 31 décembre), comme les JDR. Les RTT acquis sont
 *     utilisables jusqu'au 31 décembre de l'année en cours ; sauf placement sur le CET, le reliquat est perdu
 *     au 1er janvier suivant. Une période close est arrondie au demi-jour supérieur.
 *     Transition (migration 0027) : la tranche reprise à la mise en service (1er juin 2025 → 31 mai 2026) garde
 *     ses bornes et expire au 31/12/2026 ; la tranche ouverte au 1er juin 2026 devient l'année civile 2026.
 *   - JDR : formule légale par année civile (`detailJdr`) : jours calendaires − week-ends − fériés tombant un jour
 *     ouvré − 25 CP ouvrés − forfait annuel du cycle (ex. 218 j), avec un minimum de 0. Attribution au 1er janvier
 *     (ou à la date d'effet d'un passage au forfait en cours d'année), au prorata des jours de l'année civile passés
 *     au forfait (base 365, ou 366 si l'année est bissextile), arrondie au demi-jour supérieur.
 *     Utilisables jusqu'au 31 décembre de l'année ; le reliquat est perdu au 1er janvier suivant.
 *
 * Dates au format « AAAA-MM-JJ » : la comparaison de chaînes suit l'ordre chronologique.
 */

export type CompteurRepos = "RTT" | "JDR";

/** Période de contrat : `fin` null = en cours, sans date de fin connue. */
export type PeriodeCycle = { debut: string; fin: string | null; cycle: string };

/**
 * Paramètres d'un cycle (`public.gta_cycles_travail`) : `rttAnnuels` = RTT/an d'un cycle horaire (sans effet pour un
 * forfait jours) ; `joursForfait` = jours travaillés par an d'un forfait jours, base du calcul des JDR.
 */
export type ParamCycle = { rttAnnuels: number; forfait: boolean; joursForfait: number };

/** Nombre de jours fériés tombant du lundi au vendredi, par année (`lireFeriesOuvres`, table `gta_jours_feries`). */
export type FeriesOuvres = (annee: number) => number;

/** Tranche de droits : une période de référence RTT, ou une année civile de JDR. */
export type Tranche = {
  compteur: CompteurRepos;
  periodeDebut: string;
  periodeFin: string;
  expireLe: string;
  acquis: number;
};

/** Premières acquisitions calculées (antérieures : reprise des soldes existants, voir migration 0017). */
export type Demarrage = { rtt: string; jdr: string };

export const typeRepos = (c: ParamCycle | undefined): CompteurRepos | null =>
  !c ? null : c.forfait ? "JDR" : c.rttAnnuels > 0 ? "RTT" : null;

const deux = (n: number) => String(n).padStart(2, "0");
const iso = (a: number, m: number, j: number) => `${a}-${deux(m)}-${deux(j)}`;
const joursDansMois = (a: number, m: number) => new Date(Date.UTC(a, m, 0)).getUTCDate();
const jour = (d: string) => Number(d.slice(8, 10));
const min = (a: string, b: string) => (a < b ? a : b);
const max = (a: string, b: string) => (a > b ? a : b);

/** Arrondi au demi-jour supérieur (2,1 → 2,5 ; 2,5 → 2,5). La marge absorbe les erreurs d'arrondi binaire. */
export const arrondiDemiJourSup = (n: number) => Math.ceil(n * 2 - 1e-9) / 2;
const centiemes = (n: number) => Math.round(n * 100) / 100;

/** Année de la période de référence RTT (année civile) qui contient la date. */
export const anneeReferenceRtt = (d: string) => Number(d.slice(0, 4));

/** RTT : année civile, utilisables jusqu'au 31/12 de l'année en cours (hors transfert sur le CET). */
export const bornesRtt = (annee: number) => ({ periodeDebut: iso(annee, 1, 1), periodeFin: iso(annee, 12, 31), expireLe: iso(annee, 12, 31) });
export const bornesJdr = (annee: number) => ({ periodeDebut: iso(annee, 1, 1), periodeFin: iso(annee, 12, 31), expireLe: iso(annee, 12, 31) });

/** Bornes de la tranche en cours à la date `aujourdhui` pour un compteur. */
export const trancheCourante = (compteur: CompteurRepos, aujourdhui: string) =>
  compteur === "RTT" ? bornesRtt(anneeReferenceRtt(aujourdhui)) : bornesJdr(Number(aujourdhui.slice(0, 4)));

/**
 * Jours de la période `p` dans le mois (`annee`, `mois` 1-12), en base 30 : un avenant à effet le 10 donne
 * 9/30 à l'ancien cycle (du 1er au 9) et 21/30 au nouveau (du 10 au 30) ; la somme vaut toujours 30.
 */
export function jours30(annee: number, mois: number, p: PeriodeCycle): number {
  const debutMois = iso(annee, mois, 1);
  const finMois = iso(annee, mois, joursDansMois(annee, mois));
  const d = max(p.debut, debutMois);
  const f = p.fin === null ? finMois : min(p.fin, finMois);
  if (d > f) return 0;
  const s = Math.min(jour(d), 30);
  const e = f === finMois ? 30 : Math.min(jour(f), 30);
  return Math.max(0, e - s + 1);
}

/** RTT acquis sur un mois : Σ (RTT annuels du cycle / 12) × jours du mois sous ce cycle / 30. */
export function rttDuMois(annee: number, mois: number, periodes: PeriodeCycle[], cycles: Map<string, ParamCycle>): number {
  let total = 0;
  for (const p of periodes) {
    const c = cycles.get(p.cycle);
    if (typeRepos(c) !== "RTT") continue;
    total += (c!.rttAnnuels / 12) * (jours30(annee, mois, p) / 30);
  }
  return total;
}

const ecartJours = (d: string, f: string) =>
  (Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, jour(f)) - Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, jour(d))) / 86_400_000 + 1;

/** Congés payés déduits du calcul des JDR : 5 semaines, en jours ouvrés. */
export const CP_OUVRES = 25;

/** Calcul des JDR d'une année civile entière (forfait temps plein, sans prorata). */
export type DetailJdr = {
  annee: number;
  calendaires: number;
  weekEnds: number;
  feriesOuvres: number;
  cp: number;
  forfait: number;
  total: number;
};

/** 365, ou 366 si l'année est bissextile. */
export const joursCalendaires = (annee: number) => ecartJours(iso(annee, 1, 1), iso(annee, 12, 31));

/** Samedis et dimanches réels de l'année. */
function weekEndsDeLAnnee(annee: number): number {
  let n = 0;
  for (let t = Date.UTC(annee, 0, 1); t < Date.UTC(annee + 1, 0, 1); t += 86_400_000) if (new Date(t).getUTCDay() % 6 === 0) n++;
  return n;
}

/** JDR = jours calendaires − week-ends − fériés ouvrés − CP − forfait annuel, au moins 0. */
export function detailJdr(annee: number, forfait: number, feriesOuvres: number): DetailJdr {
  const calendaires = joursCalendaires(annee);
  const weekEnds = weekEndsDeLAnnee(annee);
  const total = Math.max(0, calendaires - weekEnds - feriesOuvres - CP_OUVRES - forfait);
  return { annee, calendaires, weekEnds, feriesOuvres, cp: CP_OUVRES, forfait, total };
}

/**
 * JDR de l'année civile avant arrondi : Σ (JDR d'une année entière, `detailJdr`) × jours de l'année passés au
 * forfait / jours de l'année (365 ou 366), parmi les périodes déjà commencées (un avenant à effet futur
 * n'attribue rien avant sa date d'effet).
 */
export function jdrDeLAnnee(
  annee: number,
  periodes: PeriodeCycle[],
  cycles: Map<string, ParamCycle>,
  aujourdhui: string,
  feriesOuvres: FeriesOuvres,
): number {
  const { periodeDebut, periodeFin } = bornesJdr(annee);
  let total = 0;
  for (const p of periodes) {
    const c = cycles.get(p.cycle);
    if (typeRepos(c) !== "JDR" || p.debut > aujourdhui) continue;
    const d = max(p.debut, periodeDebut);
    const f = p.fin === null ? periodeFin : min(p.fin, periodeFin);
    if (d > f) continue;
    total += (detailJdr(annee, c!.joursForfait, feriesOuvres(annee)).total * ecartJours(d, f)) / joursCalendaires(annee);
  }
  return total;
}

/** Cycle en vigueur à une date (dernière période commencée qui la couvre). */
export function cycleA(periodes: PeriodeCycle[], date: string): string | null {
  let cycle: string | null = null;
  for (const p of periodes) if (p.debut <= date && (p.fin === null || p.fin >= date)) cycle = p.cycle;
  return cycle;
}

/**
 * Tranches attendues à la date `aujourdhui`, hors tranches déjà périmées (expiration passée).
 * Une tranche n'est produite que si elle a des droits, ou si c'est la tranche en cours d'un cycle qui en acquiert
 * (elle peut alors recevoir une régularisation).
 */
export function calculerDroits(
  periodes: PeriodeCycle[],
  cycles: Map<string, ParamCycle>,
  aujourdhui: string,
  demarrage: Demarrage,
  feriesOuvres: FeriesOuvres,
): Tranche[] {
  const tranches: Tranche[] = [];
  const triees = [...periodes].sort((a, b) => (a.debut < b.debut ? -1 : 1));
  if (triees.length === 0) return tranches;
  const cycleDuJour = typeRepos(cycles.get(cycleA(triees, aujourdhui) ?? ""));

  /* RTT : mois révolus (crédités le 1er du mois suivant), depuis le démarrage et l'entrée du salarié. */
  const parAnnee = new Map<number, number>();
  const premier = max(demarrage.rtt, triees[0].debut);
  let a = Number(premier.slice(0, 4));
  let m = Number(premier.slice(5, 7));
  const moisCourant = aujourdhui.slice(0, 7);
  while (iso(a, m, 1).slice(0, 7) < moisCourant) {
    parAnnee.set(a, (parAnnee.get(a) ?? 0) + rttDuMois(a, m, triees, cycles));
    if (++m > 12) {
      m = 1;
      a++;
    }
  }
  const refCourante = anneeReferenceRtt(aujourdhui);
  // Tranche de l'année en cours ouverte dès que l'année couvre la mise en service.
  if (cycleDuJour === "RTT" && !parAnnee.has(refCourante) && bornesRtt(refCourante).periodeFin >= demarrage.rtt) parAnnee.set(refCourante, 0);
  for (const [annee, brut] of parAnnee) {
    const b = bornesRtt(annee);
    if (b.expireLe < aujourdhui) continue;
    // Année civile close : arrondie au demi-jour supérieur.
    const acquis = aujourdhui > b.periodeFin ? arrondiDemiJourSup(centiemes(brut)) : centiemes(brut);
    if (acquis > 0 || (annee === refCourante && cycleDuJour === "RTT")) tranches.push({ compteur: "RTT", ...b, acquis });
  }

  /* JDR : une tranche par année civile commencée, depuis le démarrage. */
  for (let annee = Number(demarrage.jdr.slice(0, 4)); annee <= Number(aujourdhui.slice(0, 4)); annee++) {
    const b = bornesJdr(annee);
    if (b.expireLe < aujourdhui) continue;
    const acquis = arrondiDemiJourSup(centiemes(jdrDeLAnnee(annee, triees, cycles, aujourdhui, feriesOuvres)));
    if (acquis > 0 || (cycleDuJour === "JDR" && annee === Number(aujourdhui.slice(0, 4)))) tranches.push({ compteur: "JDR", ...b, acquis });
  }
  return tranches;
}
