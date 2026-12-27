/**
 * Calendrier GTA (partagé serveur et navigateur) : jours fériés légaux français, jours ouvrés
 * et contrôles d'une demande. Le navigateur s'en sert pour l'affichage en temps réel,
 * le serveur refait exactement les mêmes calculs avant d'enregistrer.
 * Les dates circulent au format « AAAA-MM-JJ » et sont converties en numéros de jour UTC
 * (aucun décalage de fuseau horaire possible).
 *
 * Fermetures : jours non travaillés saisis dans le module Paramétrage (`public.gta_jours_feries` :
 * ponts, fermetures employeur, fériés ajoutés). Elles s'ajoutent toujours aux fériés légaux calculés.
 */
import {
  DEBITS,
  LIBELLES_TYPE,
  MAX_HEURES,
  formaterNombre,
  volumeDebite,
  type CompteurDebite,
  type DemiJourneeDebut,
  type DemiJourneeFin,
  type TypeDemande,
} from "./types";

const JOUR_MS = 86_400_000;
/** Durée maximale d'une demande, pour borner les calculs. */
export const MAX_JOURS_PERIODE = 366;

/** « 2026-12-25 » -> numéro de jour depuis le 1er janvier 1970, ou null si la date n'existe pas. */
export function numeroJour(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const [a, mo, j] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(a, mo - 1, j);
  const d = new Date(t);
  if (d.getUTCFullYear() !== a || d.getUTCMonth() !== mo - 1 || d.getUTCDate() !== j) return null;
  return t / JOUR_MS;
}

export const versIso = (n: number) => new Date(n * JOUR_MS).toISOString().slice(0, 10);

/** Dimanche de Pâques (algorithme grégorien anonyme), en numéro de jour. */
function paques(annee: number): number {
  const a = annee % 19;
  const b = Math.floor(annee / 100);
  const c = annee % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mois = Math.floor((h + l - 7 * m + 114) / 31);
  const jour = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(annee, mois - 1, jour) / JOUR_MS;
}

const cacheFeries = new Map<number, Map<number, string>>();

/** Les 11 jours fériés légaux de France métropolitaine (ex. 2026 : Pâques le 5 avril ; 2027 : le 28 mars). */
export function joursFeries(annee: number): Map<number, string> {
  const connu = cacheFeries.get(annee);
  if (connu) return connu;
  const fixe = (mois: number, jour: number) => Date.UTC(annee, mois - 1, jour) / JOUR_MS;
  const p = paques(annee);
  const feries = new Map<number, string>([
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
  cacheFeries.set(annee, feries);
  return feries;
}

/** Jours non travaillés paramétrés (numéro de jour -> libellé), en plus des fériés légaux. */
export type Fermetures = ReadonlyMap<number, string>;
export type JourFerme = { date: string; libelle: string };
const AUCUNE: Fermetures = new Map();

/** Liste sérialisable (« AAAA-MM-JJ ») -> table de recherche par numéro de jour. */
export function versFermetures(jours: readonly JourFerme[]): Fermetures {
  const f = new Map<number, string>();
  for (const j of jours) {
    const n = numeroJour(j.date);
    if (n !== null) f.set(n, j.libelle);
  }
  return f;
}

const annee = (n: number) => new Date(n * JOUR_MS).getUTCFullYear();
/** 0 = dimanche, 6 = samedi. */
const jourSemaine = (n: number) => (n + 4) % 7;
export const estWeekEnd = (n: number) => jourSemaine(n) === 0 || jourSemaine(n) === 6;
const ferie = (n: number, f: Fermetures) => joursFeries(annee(n)).get(n) ?? f.get(n);
export const estOuvre = (n: number, f: Fermetures = AUCUNE) => !estWeekEnd(n) && !ferie(n, f);
/** Libellé du jour férié, pont ou fermeture (légal calculé, sinon paramétré), ou undefined. */
export const nomJourFerme = (n: number, f: Fermetures = AUCUNE) => ferie(n, f);
/** Jour de la semaine, lundi = 0 … dimanche = 6. */
export const rangSemaine = (n: number) => (jourSemaine(n) + 6) % 7;

/** Date du jour à Paris, en numéro de jour. */
export function aujourdhui(): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return numeroJour(`${p.year}-${p.month}-${p.day}`)!;
}

/** Premier jour ouvré à partir de la date donnée (« AAAA-MM-JJ »), elle comprise. */
export function prochainJourOuvre(iso: string, f: Fermetures = AUCUNE): string {
  let n = numeroJour(iso);
  if (n === null) return iso;
  for (let i = 0; i < MAX_JOURS_PERIODE && !estOuvre(n, f); i++) n++;
  return versIso(n);
}

export type Periode = {
  type: TypeDemande;
  dateDebut: string;
  demiJourneeDebut: DemiJourneeDebut;
  dateFin: string;
  demiJourneeFin: DemiJourneeFin;
};

/**
 * Jours ouvrés d'une période : du lundi au vendredi, hors jours fériés, ponts et fermetures.
 * Une demi-journée de début (après-midi) ou de fin (matin) retire 0,5 si ce jour est ouvré.
 */
export function compterJoursOuvres(
  p: Omit<Periode, "type">,
  f: Fermetures = AUCUNE,
): { jours: number; feries: { date: string; nom: string }[] } {
  const debut = numeroJour(p.dateDebut);
  const fin = numeroJour(p.dateFin);
  if (debut === null || fin === null || fin < debut || fin - debut >= MAX_JOURS_PERIODE) return { jours: 0, feries: [] };
  let jours = 0;
  const feries: { date: string; nom: string }[] = [];
  for (let n = debut; n <= fin; n++) {
    const nom = ferie(n, f);
    if (nom && !estWeekEnd(n)) feries.push({ date: versIso(n), nom });
    if (estOuvre(n, f)) jours++;
  }
  if (p.demiJourneeDebut === "APRES_MIDI" && estOuvre(debut, f)) jours -= 0.5;
  if (p.demiJourneeFin === "MATIN" && estOuvre(fin, f)) jours -= 0.5;
  return { jours: Math.max(0, jours), feries };
}

/** Période en demi-journées [début, fin] incluses : 2 créneaux par jour (matin, après-midi). */
export function creneaux(p: Periode): [number, number] | null {
  const debut = numeroJour(p.dateDebut);
  const fin = numeroJour(p.dateFin);
  if (debut === null || fin === null) return null;
  const heuresSup = p.type === "HEURES_SUP";
  return [
    debut * 2 + (!heuresSup && p.demiJourneeDebut === "APRES_MIDI" ? 1 : 0),
    fin * 2 + (!heuresSup && p.demiJourneeFin === "MATIN" ? 0 : 1),
  ];
}

/** Heures supplémentaires et télétravail peuvent coexister, et tout motif pendant un préavis ; toute autre superposition est interdite. */
const compatibles = (a: TypeDemande, b: TypeDemande) =>
  a === "PREAVIS" || b === "PREAVIS" ||
  (a === "HEURES_SUP" && b === "TELETRAVAIL") || (a === "TELETRAVAIL" && b === "HEURES_SUP");

export function chevauche(a: Periode, b: Periode): boolean {
  if (compatibles(a.type, b.type)) return false;
  const x = creneaux(a);
  const y = creneaux(b);
  return !!x && !!y && x[0] <= y[1] && y[0] <= x[1];
}

export const formaterDate = (iso: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) => {
  const n = numeroJour(iso);
  return n === null ? iso : new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: "UTC" }).format(new Date(n * JOUR_MS));
};

/** « Du 21 déc. 2026 au 31 déc. 2026 (matin) », « 7 déc. 2026 (après-midi) »… */
export function decrirePeriode(p: Omit<Periode, "type">): string {
  const debut = formaterDate(p.dateDebut) + (p.demiJourneeDebut === "APRES_MIDI" ? " (après-midi)" : "");
  if (p.dateFin === p.dateDebut) return p.demiJourneeFin === "MATIN" ? `${formaterDate(p.dateDebut)} (matin)` : debut;
  return `Du ${debut} au ${formaterDate(p.dateFin)}${p.demiJourneeFin === "MATIN" ? " (matin)" : ""}`;
}

/** « 7,5 j ouvrés » ou « 3,5 h » pour les heures supplémentaires. */
export const decrireVolume = (d: { type: TypeDemande; nbJoursOuvres: number; nbHeures: number | null }) =>
  d.type === "HEURES_SUP"
    ? `${formaterNombre(d.nbHeures ?? 0)} h`
    : `${formaterNombre(d.nbJoursOuvres)} j ouvré${d.nbJoursOuvres > 1 ? "s" : ""}`;

/* ---------- Mois (« AAAA-MM ») ---------- */

/** Mois en cours à Paris. */
export function moisCourant(): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit" })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}`;
}

export const estMois = (m: unknown): m is string =>
  typeof m === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && Number(m.slice(0, 4)) >= 2000 && Number(m.slice(0, 4)) <= 2100;

/** Premier et dernier jour du mois, en « AAAA-MM-JJ ». */
export function bornesMois(mois: string): { debut: string; fin: string } {
  const [a, m] = mois.split("-").map(Number);
  return { debut: versIso(Date.UTC(a, m - 1, 1) / JOUR_MS), fin: versIso(Date.UTC(a, m, 0) / JOUR_MS) };
}

export function decalerMois(mois: string, delta: number): string {
  const [a, m] = mois.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export const libelleMois = (mois: string) =>
  new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${mois}-01T00:00:00Z`),
  );

/** Jours ouvrés du mois (numéros de jour), week-ends, fériés, ponts et fermetures exclus. */
export function joursOuvresDuMois(mois: string, f: Fermetures = AUCUNE): number[] {
  const { debut, fin } = bornesMois(mois);
  const jours: number[] = [];
  for (let n = numeroJour(debut)!; n <= numeroJour(fin)!; n++) if (estOuvre(n, f)) jours.push(n);
  return jours;
}

/**
 * Jours ouvrés d'une demande comptés dans le mois : la période est coupée aux bornes du mois,
 * et une demi-journée ne compte que si son jour tombe dans le mois.
 */
export function joursOuvresDansMois(p: Omit<Periode, "type">, mois: string, f: Fermetures = AUCUNE): number {
  const { debut, fin } = bornesMois(mois);
  if (p.dateFin < debut || p.dateDebut > fin) return 0;
  const coupeDebut = p.dateDebut < debut;
  const coupeFin = p.dateFin > fin;
  return compterJoursOuvres(
    {
      dateDebut: coupeDebut ? debut : p.dateDebut,
      demiJourneeDebut: coupeDebut ? "JOURNEE" : p.demiJourneeDebut,
      dateFin: coupeFin ? fin : p.dateFin,
      demiJourneeFin: coupeFin ? "JOURNEE" : p.demiJourneeFin,
    },
    f,
  ).jours;
}

export type Brouillon = Periode & { nbHeures: number | null; commentaire: string };

/** Soldes disponibles, en attente déduites (CP, RTT, CET en jours ; RECUP en heures). */
export type Disponible = Record<CompteurDebite, number>;

/** Dates lisibles, dans l'ordre et sur une durée admise ; renvoie sinon les erreurs correspondantes. */
function erreursPeriode(d: Pick<Brouillon, "dateDebut" | "dateFin">): string[] {
  const debut = numeroJour(d.dateDebut);
  const fin = numeroJour(d.dateFin);
  if (debut === null || fin === null)
    return [...(debut === null ? ["La date de début est obligatoire."] : []), ...(fin === null ? ["La date de fin est obligatoire."] : [])];
  if (fin < debut) return ["La date de fin doit être postérieure ou égale à la date de début."];
  if (fin - debut >= MAX_JOURS_PERIODE) return [`Une demande ne peut pas dépasser ${MAX_JOURS_PERIODE} jours.`];
  return [];
}

/**
 * Contrôles de saisie, seuls exigés pour enregistrer un brouillon (ce sont aussi ceux de la table) : période (jamais avant
 * l'embauche), demi-journées et nombre d'heures. Solde, chevauchement et justificatif ne sont contrôlés qu'à l'envoi (`controlerDemande`).
 */
export function controlerSaisie(d: Brouillon, dateEmbauche: string): string[] {
  const erreurs = erreursPeriode(d);
  if (erreurs.length > 0) return erreurs;
  if (d.dateDebut < dateEmbauche) return [`Une demande ne peut pas commencer avant votre date d'embauche (${formaterDate(dateEmbauche)}).`];
  if (d.type === "HEURES_SUP") {
    if (d.nbHeures === null || !(d.nbHeures > 0)) return ["Indiquez le nombre d'heures supplémentaires."];
    if (d.nbHeures > MAX_HEURES) return [`Le nombre d'heures ne peut pas dépasser ${MAX_HEURES}.`];
    if (Math.round(d.nbHeures * 4) !== d.nbHeures * 4) return ["Le nombre d'heures se saisit par quarts d'heure (ex. 1,25)."];
  } else if (d.dateDebut === d.dateFin && d.demiJourneeDebut === "APRES_MIDI" && d.demiJourneeFin === "MATIN")
    return ["Sur une seule journée, choisissez soit l'après-midi, soit le matin."];
  return [];
}

/**
 * Contrôles bloquants d'une demande. Renvoie le nombre de jours ouvrés calculé et la liste des erreurs
 * (vide si la demande peut être soumise). `existantes` : demandes EN_ATTENTE ou VALIDEE du salarié.
 */
export function controlerDemande(
  d: Brouillon,
  disponible: Disponible,
  existantes: (Periode & { id: number })[],
  dateEmbauche: string,
  f: Fermetures = AUCUNE,
): { jours: number; erreurs: string[] } {
  const periode = erreursPeriode(d);
  if (periode.length > 0) return { jours: 0, erreurs: periode };
  const erreurs = controlerSaisie(d, dateEmbauche);
  const heuresSup = d.type === "HEURES_SUP";
  const jours = heuresSup ? 0 : compterJoursOuvres(d, f).jours;
  if (!heuresSup && jours === 0 && erreurs.length === 0)
    erreurs.push("La période ne contient aucun jour ouvré (week-ends, jours fériés et ponts exclus).");

  const conflit = existantes.find((e) => chevauche(d, e));
  if (conflit)
    erreurs.push(
      `Chevauchement avec votre demande de ${LIBELLES_TYPE[conflit.type].toLowerCase()} : ${decrirePeriode(conflit).replace(/^Du /, "du ")}.`,
    );

  const debit = DEBITS[d.type];
  if (debit) {
    const volume = volumeDebite(d.type, jours);
    if (volume > disponible[debit.compteur])
      erreurs.push(
        `Solde ${debit.libelle} insuffisant : ${formaterNombre(volume)} ${debit.unite} demandé${volume > 1 ? "s" : ""}, ` +
          `${formaterNombre(Math.max(0, disponible[debit.compteur]))} ${debit.unite} disponibles (demandes en attente déduites).`,
      );
  }

  return { jours, erreurs };
}
