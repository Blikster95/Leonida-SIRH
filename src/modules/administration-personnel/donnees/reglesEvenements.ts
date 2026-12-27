/** Suivi des événements d'absence : types et règles partagés entre l'écran et les actions serveur. */

/** Motifs GTA exclus du suivi : le télétravail, les heures supplémentaires et le préavis ne sont pas des absences. */
export const MOTIFS_EXCLUS = ["TELETRAVAIL", "HEURES_SUP", "PREAVIS"] as const;

/** Libellés des motifs d'absence de la GTA (codes de public.gta_demandes.type_demande). */
export const LIBELLES_EVENEMENT: Record<string, string> = {
  CP: "Congés payés",
  RTT: "RTT / Jours de repos (JDR)",
  CET: "Congé CET",
  RECUPERATION: "Récupération",
  REPOS_COMPENSATEUR: "Repos compensateur",
  RCE: "Repos compensateur équivalent (RCE)",
  MARIAGE_SALARIE: "Congé mariage du salarié",
  MARIAGE_FAMILLE: "Congé mariage membre de la famille",
  DECES_FAMILLE: "Congé décès événement familial",
  ENFANT_MALADE: "Congé enfant malade",
  PROCHE_AIDANT: "Absence proche aidant",
  ACCORD_HANDICAP: "Absence accord handicap",
  CONTRAT_ECOLE: "Contrat école (alternants)",
  FORMATION_PAYEE: "Formation payée",
  BILAN_COMPETENCES: "Bilan de compétences",
  MALADIE: "Arrêt maladie",
  ABSENCE_REMUNEREE: "Absence rémunérée",
  ABSENCE_NON_REMUNEREE: "Congé sans solde",
  GARDE_NATIONALE_PAYEE: "Garde nationale payée",
  GARDE_NATIONALE_NON_PAYEE: "Garde nationale non payée",
  FORMATION_POMPIER: "Formation pompier volontaire",
  CONGE_SABBATIQUE: "Congé sabbatique",
};
export const libelleEvenement = (type: string) => LIBELLES_EVENEMENT[type] ?? type;

export type Evenement = {
  id: number;
  type: string;
  date_debut: string;
  demi_journee_debut: "JOURNEE" | "APRES_MIDI";
  date_fin: string;
  demi_journee_fin: "JOURNEE" | "MATIN";
  /** Cases enregistrées en base (corrections RH antérieures). */
  modifie: boolean;
  supprime: boolean;
};

/** Correction en attente d'enregistrement sur un événement. */
export type Correction = { id: number; date_debut: string; date_fin: string; supprime: boolean };

export type ResultatEvenements = { ok: true; message: string } | { ok: false; erreur: string };

export const MAX_JOURS_EVENEMENT = 366;
const JOUR_MS = 86_400_000;

export const estDateIso = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);

const numeroJour = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / JOUR_MS;

/** Un changement de date remet la demi-journée concernée à « journée entière ». */
export function appliquer(e: Evenement, c: Correction | undefined): Evenement {
  if (!c) return e;
  return {
    ...e,
    date_debut: c.date_debut,
    demi_journee_debut: c.date_debut === e.date_debut ? e.demi_journee_debut : "JOURNEE",
    date_fin: c.date_fin,
    demi_journee_fin: c.date_fin === e.date_fin ? e.demi_journee_fin : "JOURNEE",
    supprime: e.supprime || c.supprime,
  };
}

/** Erreur de saisie des dates d'un événement, ou null. */
export function erreurDates(debut: string, fin: string): string | null {
  if (!estDateIso(debut) || !estDateIso(fin)) return "Saisissez une date de début et une date de fin valides.";
  if (fin < debut) return "La date de fin doit être postérieure ou égale à la date de début.";
  if (numeroJour(fin) - numeroJour(debut) >= MAX_JOURS_EVENEMENT) return `Un événement ne peut pas dépasser ${MAX_JOURS_EVENEMENT} jours.`;
  return null;
}

/** Créneaux en demi-journées [début, fin] inclus : deux par jour (matin, après-midi). */
function creneaux(e: Evenement): [number, number] {
  return [
    numeroJour(e.date_debut) * 2 + (e.demi_journee_debut === "APRES_MIDI" ? 1 : 0),
    numeroJour(e.date_fin) * 2 + (e.demi_journee_fin === "MATIN" ? 0 : 1),
  ];
}

const jjmmaaaa = (iso: string) => iso.split("-").reverse().join("/");
export const decrireEvenement = (e: Evenement) =>
  `« ${libelleEvenement(e.type)} » du ${jjmmaaaa(e.date_debut)}${e.demi_journee_debut === "APRES_MIDI" ? " (après-midi)" : ""} ` +
  `au ${jjmmaaaa(e.date_fin)}${e.demi_journee_fin === "MATIN" ? " (matin)" : ""}`;

/** Paires d'événements actifs (non supprimés) qui se chevauchent, décrites en clair. */
export function chevauchements(evenements: Evenement[]): string[] {
  const actifs = evenements.filter((e) => !e.supprime).sort((a, b) => creneaux(a)[0] - creneaux(b)[0]);
  const conflits: string[] = [];
  for (let i = 0; i < actifs.length; i++) {
    const [, finA] = creneaux(actifs[i]);
    for (let j = i + 1; j < actifs.length; j++) {
      const [debutB] = creneaux(actifs[j]);
      if (debutB > finA) break;
      conflits.push(`${decrireEvenement(actifs[i])} chevauche ${decrireEvenement(actifs[j])}.`);
    }
  }
  return conflits;
}

export const MESSAGE_CHEVAUCHEMENT =
  "Enregistrement impossible : des événements actifs se chevauchent. Corrigez les dates (ou supprimez l'un des événements) avant d'enregistrer.";

// --- Jours ouvrés (même règle que la GTA : lundi-vendredi, hors fériés légaux et jours fermés paramétrés). ---

function paques(annee: number): number {
  const a = annee % 19, b = Math.floor(annee / 100), c = annee % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return Date.UTC(annee, Math.floor(n / 31) - 1, (n % 31) + 1) / JOUR_MS;
}

function feriesLegaux(annee: number): Set<number> {
  const fixe = (mois: number, jour: number) => Date.UTC(annee, mois - 1, jour) / JOUR_MS;
  const p = paques(annee);
  return new Set([fixe(1, 1), p + 1, fixe(5, 1), fixe(5, 8), p + 39, p + 50, fixe(7, 14), fixe(8, 15), fixe(11, 1), fixe(11, 11), fixe(12, 25)]);
}

/** Jours ouvrés d'un événement ; une demi-journée de début ou de fin retire 0,5 si ce jour est ouvré. */
export function joursOuvres(e: Evenement, fermetures: ReadonlySet<string>): number {
  const debut = numeroJour(e.date_debut), fin = numeroJour(e.date_fin);
  const cache = new Map<number, Set<number>>();
  const ouvre = (n: number) => {
    const jour = (n + 4) % 7;
    if (jour === 0 || jour === 6) return false;
    const annee = new Date(n * JOUR_MS).getUTCFullYear();
    if (!cache.has(annee)) cache.set(annee, feriesLegaux(annee));
    return !cache.get(annee)!.has(n) && !fermetures.has(new Date(n * JOUR_MS).toISOString().slice(0, 10));
  };
  let jours = 0;
  for (let n = debut; n <= fin; n++) if (ouvre(n)) jours++;
  if (e.demi_journee_debut === "APRES_MIDI" && ouvre(debut)) jours -= 0.5;
  if (e.demi_journee_fin === "MATIN" && ouvre(fin)) jours -= 0.5;
  return Math.max(0, jours);
}
