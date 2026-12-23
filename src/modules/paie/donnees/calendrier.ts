/**
 * Jours ouvrés d'une absence comptés dans un mois. Même règle que la GTA (lundi au vendredi, hors fériés légaux, ponts et
 * fermetures), réécrite ici car un module n'importe pas le code interne d'un autre.
 */
const JOUR_MS = 86_400_000;
const numero = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / JOUR_MS;

/** Dimanche de Pâques (algorithme grégorien anonyme), en numéro de jour. */
function paques(annee: number): number {
  const a = annee % 19;
  const b = Math.floor(annee / 100);
  const c = annee % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const x = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return Date.UTC(annee, Math.floor(x / 31) - 1, (x % 31) + 1) / JOUR_MS;
}

/** Fériés légaux de France métropolitaine, en numéros de jour. */
function feriesLegaux(annee: number): number[] {
  const p = paques(annee);
  const fixes = [[1, 1], [5, 1], [5, 8], [7, 14], [8, 15], [11, 1], [11, 11], [12, 25]].map(([m, j]) => Date.UTC(annee, m - 1, j) / JOUR_MS);
  return [...fixes, p + 1, p + 39, p + 50];
}

export type Absence = {
  dateDebut: string;
  demiJourneeDebut: "JOURNEE" | "APRES_MIDI";
  dateFin: string;
  demiJourneeFin: "JOURNEE" | "MATIN";
};

// 1er janvier 1970 = jeudi : (n + 4) % 7 vaut 0 le dimanche et 6 le samedi.
const enSemaine = (n: number) => (n + 4) % 7 !== 0 && (n + 4) % 7 !== 6;
const joursFermes = (annee: number, fermetures: readonly string[]) => new Set([...feriesLegaux(annee), ...fermetures.map(numero)]);

/** `debut` et `fin` : bornes du mois ; `fermetures` : jours non travaillés du Paramétrage (« AAAA-MM-JJ »). */
export function joursOuvresDansMois(a: Absence, debut: string, fin: string, fermetures: readonly string[]): number {
  const fermes = joursFermes(Number(debut.slice(0, 4)), fermetures);
  const ouvre = (n: number) => enSemaine(n) && !fermes.has(n);
  const [d, f] = [numero(a.dateDebut), numero(a.dateFin)];
  let jours = 0;
  for (let n = Math.max(d, numero(debut)); n <= Math.min(f, numero(fin)); n++) {
    if (!ouvre(n)) continue;
    jours += 1;
    if (n === d && a.demiJourneeDebut === "APRES_MIDI") jours -= 0.5;
    if (n === f && a.demiJourneeFin === "MATIN") jours -= 0.5;
  }
  return Math.max(0, jours);
}

/** Emploi du salarié, bornes comprises ; `fin` null : sans terme. */
export type Intervalle = { debut: string; fin: string | null };

/** Présence dans le mois : union des intervalles, une journée couverte deux fois ne compte qu'une fois. */
export function presenceDansMois(intervalles: readonly Intervalle[], debut: string, fin: string, fermetures: readonly string[]) {
  const fermes = joursFermes(Number(debut.slice(0, 4)), fermetures);
  const bornes = intervalles.map((i) => [numero(i.debut), i.fin === null ? Infinity : numero(i.fin)]);
  const r = { joursSemaine: 0, joursSemainePresents: 0, joursOuvresPresents: 0 };
  for (let n = numero(debut); n <= numero(fin); n++) {
    if (!enSemaine(n)) continue;
    r.joursSemaine++;
    if (!bornes.some(([d, f]) => n >= d && n <= f)) continue;
    r.joursSemainePresents++;
    if (!fermes.has(n)) r.joursOuvresPresents++;
  }
  return r;
}
