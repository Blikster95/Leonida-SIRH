/** Types, bornes et contrôles partagés (serveur et navigateur) du module Paie. */

/** À afficher partout où un paramètre, un calcul, un bulletin ou une DSN apparaît. */
export const MENTION_PEDAGOGIQUE = "Simulation pédagogique — cotisations forfaitaires non conformes à la législation";

/** `matricule` : ligne du tableau en faute. */
export type EtatAction = { ok: true; message: string; jeton: number } | { ok: false; erreur: string; matricule?: number } | null;

export type Entreprise = {
  raisonSociale: string;
  siret: string;
  codeNaf: string;
  convention: string;
  adresse: string;
  codePostal: string;
  ville: string;
};

/* ---------- Périodes (public.paie_periodes) ---------- */

export type StatutPeriode = "EN_COURS" | "VALIDEE";
export const LIBELLES_STATUT: Record<StatutPeriode, string> = { EN_COURS: "En cours", VALIDEE: "Validée" };
export type PeriodePaie = { id: number; annee: number; mois: number; statut: StatutPeriode };
export const ANNEES_PERIODE = { min: 2000, max: 2100 } as const;

/** « 2026-12 » : forme des adresses et des calculs. */
export const cleMois = (p: Pick<PeriodePaie, "annee" | "mois">) => `${p.annee}-${String(p.mois).padStart(2, "0")}`;
export const libelleMois = (p: Pick<PeriodePaie, "annee" | "mois">) =>
  new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(p.annee, p.mois - 1, 1)));
/** Premier et dernier jour du mois, en « AAAA-MM-JJ ». */
export const bornesMois = (p: Pick<PeriodePaie, "annee" | "mois">) => ({
  debut: new Date(Date.UTC(p.annee, p.mois - 1, 1)).toISOString().slice(0, 10),
  fin: new Date(Date.UTC(p.annee, p.mois, 0)).toISOString().slice(0, 10),
});

/* ---------- Ancienneté (IDCC 1513) ---------- */

export type PalierAnciennete = { annees: number; taux: number };

/** Années révolues entre deux dates « AAAA-MM-JJ » (0 si `depuis` est postérieure). */
export function anneesRevolues(depuis: string, au: string): number {
  const ecart = Number(au.slice(0, 4)) - Number(depuis.slice(0, 4));
  return Math.max(0, au.slice(5) >= depuis.slice(5) ? ecart : ecart - 1);
}
/** Palier le plus élevé atteint, ou null. */
export const palierAtteint = (paliers: readonly PalierAnciennete[], annees: number): PalierAnciennete | null =>
  paliers.reduce<PalierAnciennete | null>((m, p) => (p.annees <= annees && (!m || p.annees > m.annees) ? p : m), null);

/* ---------- Variables mensuelles (public.paie_variables) ---------- */

export const TAUX_HEURES_SUP_DEFAUT = 25;

export type Variables = {
  heuresSup: number;
  tauxHeuresSup: number;
  prime: number;
  libellePrime: string;
  absences: number;
  sourceGta: boolean;
};
export const VARIABLES_VIDES: Variables = { heuresSup: 0, tauxHeuresSup: TAUX_HEURES_SUP_DEFAUT, prime: 0, libellePrime: "", absences: 0, sourceGta: false };

/** Raison pour laquelle les heures supplémentaires sont fermées à ce salarié, ou null. */
export type BlocageHeuresSup = "Forfait jours" | "Stage" | null;

export type SalariePaie = {
  matricule: number;
  prenom: string;
  nom: string;
  codeService: string;
  contrat: string;
  cycle: string;
  /** Date d'ancienneté, sinon date d'embauche. */
  ancienneteDepuis: string;
  salaire: number;
  /** Taux de temps de travail (1 = temps plein) et durée hebdomadaire du cycle à temps plein. */
  etp: number;
  heuresHebdo: number;
  blocageHeuresSup: BlocageHeuresSup;
};
export type LigneVariables = SalariePaie & { annees: number; tauxAnciennete: number; variables: Variables };

/** Saisie brute d'une ligne, telle qu'envoyée par le navigateur. */
export type SaisieVariables = { matricule: number; heuresSup: string; tauxHeuresSup: string; prime: string; libellePrime: string; absences: string };

export const BORNES_VARIABLES = {
  heuresSup: { max: 200, pas: 0.25, nom: "heures sup" },
  tauxHeuresSup: { max: 300, pas: 0.01, nom: "taux des heures sup" },
  prime: { max: 99999.99, pas: 0.01, nom: "prime" },
  absences: { max: 31, pas: 0.5, nom: "jours d'absence" },
} as const;
export const MAX_LIBELLE_PRIME = 120;

const NOMBRE = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
export const formaterNombre = (n: number) => NOMBRE.format(n);
const EUROS = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
export const formaterEuros = (n: number) => EUROS.format(n);

/** Contrôle une ligne saisie. Heures sup : refusées si `blocage` est renseigné. */
export function lireSaisie(s: SaisieVariables, blocage: BlocageHeuresSup): { valeurs: Omit<Variables, "sourceGta"> } | { erreur: string } {
  const lu = {} as Record<keyof typeof BORNES_VARIABLES, number>;
  for (const cle of Object.keys(BORNES_VARIABLES) as (keyof typeof BORNES_VARIABLES)[]) {
    const { max, pas, nom } = BORNES_VARIABLES[cle];
    const texte = s[cle].trim().replace(",", ".");
    // Case vidée : la valeur par défaut (0, ou 25 % pour le taux).
    const n = texte === "" ? (cle === "tauxHeuresSup" ? TAUX_HEURES_SUP_DEFAUT : 0) : Number(texte);
    if (!Number.isFinite(n) || n < 0 || n > max) return { erreur: `${nom} : nombre compris entre 0 et ${formaterNombre(max)}` };
    if (Math.abs(Math.round(n / pas) * pas - n) > 1e-6) return { erreur: `${nom} : multiple de ${formaterNombre(pas)}` };
    lu[cle] = Math.round(n * 100) / 100;
  }
  if (blocage && lu.heuresSup > 0) return { erreur: `heures sup non ouvertes (${blocage.toLowerCase()})` };
  const libellePrime = s.libellePrime.trim().replace(/\s+/g, " ");
  if (libellePrime.length > MAX_LIBELLE_PRIME) return { erreur: `libellé de la prime : ${MAX_LIBELLE_PRIME} caractères au plus` };
  if (lu.prime > 0 && !libellePrime) return { erreur: "indiquez le libellé de la prime" };
  return {
    valeurs: {
      heuresSup: lu.heuresSup,
      tauxHeuresSup: lu.heuresSup > 0 ? lu.tauxHeuresSup : TAUX_HEURES_SUP_DEFAUT,
      prime: lu.prime,
      libellePrime: lu.prime > 0 ? libellePrime : "",
      absences: lu.absences,
    },
  };
}

/* ---------- Récapitulatif des bulletins d'une période ---------- */

export type LigneRecapitulatif = {
  matricule: number;
  prenom: string;
  nom: string;
  /** Bulletin enregistré (période validée), null en prévisualisation. */
  idBulletin: number | null;
  brutTotal: number;
  cotisationsSalariales: number;
  cotisationsPatronales: number;
  netAPayer: number;
  coutEmployeur: number;
  /** Résultats inhabituels à contrôler. */
  points: string[];
};
/** `sansSalaire` : salariés dont le salaire manque, ils bloquent la validation. */
export type Previsualisation = { ok: true; lignes: LigneRecapitulatif[]; sansSalaire: string[] } | { ok: false; erreur: string };
