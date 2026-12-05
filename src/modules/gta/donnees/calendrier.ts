/**
 * Calendrier GTA (partagé serveur et navigateur) : jours fériés légaux français, jours ouvrés
 * et contrôles d'une demande. Le navigateur s'en sert pour l'affichage en temps réel,
 * le serveur refait exactement les mêmes calculs avant d'enregistrer.
 * Les dates circulent au format « AAAA-MM-JJ » et sont converties en numéros de jour UTC
 * (aucun décalage de fuseau horaire possible).
 */
import {
  LIBELLES_TYPE,
  MAX_HEURES,
  TYPES_DECOMPTES,
  formaterNombre,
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

const versIso = (n: number) => new Date(n * JOUR_MS).toISOString().slice(0, 10);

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

const annee = (n: number) => new Date(n * JOUR_MS).getUTCFullYear();
/** 0 = dimanche, 6 = samedi. */
const jourSemaine = (n: number) => (n + 4) % 7;
const estWeekEnd = (n: number) => jourSemaine(n) === 0 || jourSemaine(n) === 6;
const ferie = (n: number) => joursFeries(annee(n)).get(n);
export const estOuvre = (n: number) => !estWeekEnd(n) && !ferie(n);

/** Premier jour ouvré à partir de la date donnée (« AAAA-MM-JJ »), elle comprise. */
export function prochainJourOuvre(iso: string): string {
  let n = numeroJour(iso);
  if (n === null) return iso;
  while (!estOuvre(n)) n++;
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
 * Jours ouvrés d'une période : du lundi au vendredi, hors jours fériés.
 * Une demi-journée de début (après-midi) ou de fin (matin) retire 0,5 si ce jour est ouvré.
 */
export function compterJoursOuvres(p: Omit<Periode, "type">): { jours: number; feries: { date: string; nom: string }[] } {
  const debut = numeroJour(p.dateDebut);
  const fin = numeroJour(p.dateFin);
  if (debut === null || fin === null || fin < debut || fin - debut >= MAX_JOURS_PERIODE) return { jours: 0, feries: [] };
  let jours = 0;
  const feries: { date: string; nom: string }[] = [];
  for (let n = debut; n <= fin; n++) {
    const nom = ferie(n);
    if (nom && !estWeekEnd(n)) feries.push({ date: versIso(n), nom });
    if (estOuvre(n)) jours++;
  }
  if (p.demiJourneeDebut === "APRES_MIDI" && estOuvre(debut)) jours -= 0.5;
  if (p.demiJourneeFin === "MATIN" && estOuvre(fin)) jours -= 0.5;
  return { jours: Math.max(0, jours), feries };
}

/** Période en demi-journées [début, fin] incluses : 2 créneaux par jour (matin, après-midi). */
function creneaux(p: Periode): [number, number] | null {
  const debut = numeroJour(p.dateDebut);
  const fin = numeroJour(p.dateFin);
  if (debut === null || fin === null) return null;
  const heuresSup = p.type === "HEURES_SUP";
  return [
    debut * 2 + (!heuresSup && p.demiJourneeDebut === "APRES_MIDI" ? 1 : 0),
    fin * 2 + (!heuresSup && p.demiJourneeFin === "MATIN" ? 0 : 1),
  ];
}

/** Heures supplémentaires et télétravail peuvent coexister ; toute autre superposition est interdite. */
const compatibles = (a: TypeDemande, b: TypeDemande) =>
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

export type Brouillon = Periode & { nbHeures: number | null; commentaire: string };

/** Soldes disponibles, en attente déduites. */
export type Disponible = Record<(typeof TYPES_DECOMPTES)[number], number>;

/**
 * Contrôles bloquants d'une demande. Renvoie le nombre de jours ouvrés calculé et la liste des erreurs
 * (vide si la demande peut être soumise). `existantes` : demandes EN_ATTENTE ou VALIDEE du salarié.
 */
export function controlerDemande(
  d: Brouillon,
  disponible: Disponible,
  existantes: (Periode & { id: number })[],
): { jours: number; erreurs: string[] } {
  const erreurs: string[] = [];
  const debut = numeroJour(d.dateDebut);
  const fin = numeroJour(d.dateFin);
  const heuresSup = d.type === "HEURES_SUP";

  if (debut === null) erreurs.push("La date de début est obligatoire.");
  if (fin === null) erreurs.push("La date de fin est obligatoire.");
  if (debut === null || fin === null) return { jours: 0, erreurs };
  if (fin < debut) return { jours: 0, erreurs: ["La date de fin doit être postérieure ou égale à la date de début."] };
  if (fin - debut >= MAX_JOURS_PERIODE) return { jours: 0, erreurs: [`Une demande ne peut pas dépasser ${MAX_JOURS_PERIODE} jours.`] };
  if (!heuresSup && debut === fin && d.demiJourneeDebut === "APRES_MIDI" && d.demiJourneeFin === "MATIN")
    erreurs.push("Sur une seule journée, choisissez soit l'après-midi, soit le matin.");

  const jours = heuresSup ? 0 : compterJoursOuvres(d).jours;

  if (heuresSup) {
    if (d.nbHeures === null || !(d.nbHeures > 0)) erreurs.push("Indiquez le nombre d'heures supplémentaires.");
    else if (d.nbHeures > MAX_HEURES) erreurs.push(`Le nombre d'heures ne peut pas dépasser ${MAX_HEURES}.`);
    else if (Math.round(d.nbHeures * 4) !== d.nbHeures * 4) erreurs.push("Le nombre d'heures se saisit par quarts d'heure (ex. 1,25).");
  } else if (jours === 0 && erreurs.length === 0) {
    erreurs.push("La période ne contient aucun jour ouvré (week-ends et jours fériés exclus).");
  }

  const conflit = existantes.find((e) => chevauche(d, e));
  if (conflit)
    erreurs.push(
      `Chevauchement avec votre demande de ${LIBELLES_TYPE[conflit.type].toLowerCase()} du ${formaterDate(conflit.dateDebut)}` +
        (conflit.dateFin !== conflit.dateDebut ? ` au ${formaterDate(conflit.dateFin)}` : "") +
        ".",
    );

  if ((d.type === "CP" || d.type === "RTT") && jours > disponible[d.type])
    erreurs.push(
      `Solde ${d.type === "CP" ? "de congés payés" : "de RTT"} insuffisant : ${formaterNombre(jours)} j demandés, ` +
        `${formaterNombre(Math.max(0, disponible[d.type]))} j disponibles (demandes en attente déduites).`,
    );

  return { jours, erreurs };
}
