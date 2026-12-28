/** Types, libellés et petits utilitaires partagés (serveur et navigateur) du module Entretiens & Performance. */

import { DATE_ISO } from "@/core/outils";

/** Réponse d'une action de formulaire ; `jeton` distingue deux succès successifs. */
export type EtatAction = { ok: true; message: string; jeton: number } | { ok: false; erreur: string } | null;

export const TYPES_CAMPAGNE = {
  ANNUEL: "Entretien annuel",
  PARCOURS_PRO: "Parcours professionnel",
  MI_ANNEE: "Point de mi-année",
} as const;
export type TypeCampagne = keyof typeof TYPES_CAMPAGNE;

/**
 * L'entretien de parcours professionnel ne porte pas sur l'évaluation du travail du salarié (C. trav., art. L6315-1) :
 * ni évaluation globale, ni objectifs, ni place dans la matrice 9-box. Les autres types en comportent.
 */
export const evalueLeTravail = (type: TypeCampagne) => type !== "PARCOURS_PRO";

export const POPULATIONS = { TOUS: "Tous les salariés", SERVICE: "Un service", CONTRAT: "Un type de contrat" } as const;
export type TypePopulation = keyof typeof POPULATIONS;

export const STATUTS_CAMPAGNE = { BROUILLON: "Brouillon", OUVERTE: "Ouverte", CLOTUREE: "Clôturée" } as const;
export type StatutCampagne = keyof typeof STATUTS_CAMPAGNE;

/** Statuts d'un dossier, dans l'ordre du parcours. */
export const STATUTS_DOSSIER = { BROUILLON: "Brouillon", EN_COURS: "En cours", SOUMIS: "Soumis", SIGNE: "Signé" } as const;
export type StatutDossier = keyof typeof STATUTS_DOSSIER;
export const ORDRE_STATUTS = Object.keys(STATUTS_DOSSIER) as StatutDossier[];

export const NOM_CAMPAGNE = { min: 2, max: 120 } as const;

export type Campagne = {
  id: number;
  nom: string;
  type: TypeCampagne;
  debut: string;
  cloture: string;
  population: TypePopulation;
  populationValeur: string | null;
  statut: StatutCampagne;
  /** Dossiers attendus par statut (un salarié parti sans avoir signé n'est plus attendu). */
  nombres: Record<StatutDossier, number>;
  total: number;
};

/**
 * Entretien de parcours professionnel dû (C. trav., art. L6315-1) :
 * première année d'embauche, dernier entretien trop ancien, ou aucun entretien enregistré après la première année.
 */
export type MotifParcours = "PREMIERE_ANNEE" | "PERIODIQUE" | "JAMAIS";

export type DossierSuivi = {
  id: number;
  idCollaborateur: number;
  nom: string;
  prenom: string;
  service: string;
  statut: StatutDossier;
  idEvaluateur: number | null;
  nomEvaluateur: string | null;
  prenomEvaluateur: string | null;
  evaluateurPresent: boolean;
  /** Finalisé par son évaluateur : seule la prise de connaissance du salarié manque. */
  finalise: boolean;
  /** Campagne « Parcours professionnel » uniquement. */
  parcours: MotifParcours | null;
};

export type DossierEquipe = {
  id: number;
  nom: string;
  prenom: string;
  poste: string;
  statut: StatutDossier;
  idCampagne: number;
  campagne: string;
  type: TypeCampagne;
  cloture: string;
  statutCampagne: StatutCampagne;
  nomEvaluateur: string | null;
  prenomEvaluateur: string | null;
  /** L'utilisateur est l'évaluateur du dossier (ou RH_ADMIN) : il peut l'ouvrir. */
  accessible: boolean;
};

/** Choix de population proposés à la création, avec leur nombre de salariés actifs. */
export type ChoixPopulation = { total: number; services: { code: string; n: number }[]; contrats: { code: string; n: number }[] };

/** « 2026-12-19 » → « 19/12/2026 » */
export const formaterDate = (iso: string) => iso.split("-").reverse().join("/");

export const pluriel = (n: number, un: string, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;

/** Part des dossiers signés, arrondie à l'inférieur : 100 % seulement quand tout est signé. */
export const avancement = ({ signes, total }: { signes: number; total: number }) => (total ? Math.floor((signes * 100) / total) : 0);

/** Campagne encore ouverte après sa date de clôture, avec des entretiens à signer. */
export const estEnRetard = (c: Campagne, aujourdhui: string) => c.statut === "OUVERTE" && c.cloture < aujourdhui && c.nombres.SIGNE < c.total;

/* ---------- Dossier d'entretien (Lot 2) ---------- */

/** Date « AAAA-MM-JJ » qui existe au calendrier (refuse le 31 février). */
export const dateValide = (s: string) => {
  if (!DATE_ISO.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
};

export const lienDossier = (id: number) => `/entretiens/${id}`;

export const NOTES = [1, 2, 3, 4, 5] as const;
export const OBJECTIFS = { min: 3, max: 5, intituleMin: 2, intituleMax: 200, indicateurMax: 500 } as const;
/** Longueur maximale d'un texte libre, puis du commentaire d'une compétence. */
export const TEXTE_MAX = 5000;
export const COMMENTAIRE_MAX = 1000;

export type MonEntretien = {
  id: number;
  campagne: string;
  type: TypeCampagne;
  cloture: string;
  statutCampagne: StatutCampagne;
  statut: StatutDossier;
  nomEvaluateur: string | null;
  prenomEvaluateur: string | null;
  /** Soumis par l'évaluateur, pas encore validé par le collaborateur. */
  aValider: boolean;
};

/** Place de l'utilisateur dans un dossier ; LECTEUR = RH_ADMIN qui n'en est ni le collaborateur ni l'évaluateur. */
export type RoleDossier = "COLLABORATEUR" | "EVALUATEUR" | "LECTEUR";

export type NoteCompetence = { id: number; libelle: string; famille: string; note: number | null; sur10: number | null; commentaire: string };
export type Objectif = { intitule: string; indicateur: string; echeance: string; poids: number | null };

export const STATUTS_OBJECTIF = { NON_DEMARRE: "Non démarré", EN_COURS: "En cours", ATTEINT: "Atteint", NON_ATTEINT: "Non atteint" } as const;
export type StatutObjectif = keyof typeof STATUTS_OBJECTIF;

/** Point d'avancement ; `le` : « 19/12/2026 à 14:32 », heure de Paris. */
export type PointSuivi = { id: number; statut: StatutObjectif; commentaire: string; auteur: string | null; le: string };
/** Objectif enregistré, avec son statut courant et ses points de suivi du plus ancien au plus récent. */
export type ObjectifSuivi = Objectif & { id: number; statut: StatutObjectif; suivi: PointSuivi[] };

export type Dossier = {
  id: number;
  statut: StatutDossier;
  role: RoleDossier;
  /** Évaluation pas encore soumise : son contenu n'est pas transmis au collaborateur. */
  masque: boolean;
  campagne: string;
  type: TypeCampagne;
  debut: string;
  cloture: string;
  statutCampagne: StatutCampagne;
  collaborateur: string;
  poste: string;
  service: string;
  evaluateur: string | null;
  bilanManager: string;
  bilanCollaborateur: string;
  mobilite: string;
  formation: string;
  evolution: string;
  commentaire: string;
  noteGlobale: number | null;
  competences: NoteCompetence[];
  objectifs: ObjectifSuivi[];
  /** « 19/12/2026 à 14:32:05 », heure de Paris. */
  vuLe: string | null;
  finaliseLe: string | null;
  mappingSur10: boolean;
  libellesNotes: Record<string, string>;
  libellesEval: Record<string, string>;
};

export type SaisieEvaluateur = {
  bilan: string;
  noteGlobale: number | null;
  notes: { id: number; note: number | null; commentaire: string }[];
  objectifs: Objectif[];
};
export type SaisieCollaborateur = { bilan: string; mobilite: string; formation: string; evolution: string; commentaire: string };

/**
 * Ce que l'utilisateur peut faire dans un dossier. Seule source de la règle : l'écran s'en sert pour l'affichage et
 * chaque action serveur la réapplique sur la ligne verrouillée. Un dossier signé ou une campagne close ne change plus ;
 * seul l'avancement des objectifs d'un dossier signé se suit toute l'année, même campagne close.
 */
export function droitsDossier(d: { role: RoleDossier; statut: StatutDossier; statutCampagne: StatutCampagne; vu: boolean; finalise: boolean }) {
  const ouvert = d.statutCampagne === "OUVERTE" && d.statut !== "SIGNE";
  const soumis = d.statut === "SOUMIS";
  const collaborateur = ouvert && d.role === "COLLABORATEUR" && !d.vu;
  return {
    evaluer: ouvert && d.role === "EVALUATEUR" && !soumis,
    finaliser: ouvert && d.role === "EVALUATEUR" && soumis && !d.finalise,
    completer: collaborateur,
    /** Commentaire et « Vu et pris connaissance » : une fois l'évaluation soumise. */
    valider: collaborateur && soumis,
    /** Suivi des objectifs : les trois rôles ayant accès au dossier (collaborateur, évaluateur, RH_ADMIN). */
    suivre: d.statut === "SIGNE",
  };
}

export const objectifVide = (o: Objectif) => !o.intitule.trim() && !o.indicateur.trim() && !o.echeance && o.poids === null;

/** Somme des poids en centièmes de %, pour comparer exactement à 100 % sans erreur d'arrondi. */
const centiemes = (objectifs: Pick<Objectif, "poids">[]) => objectifs.reduce((t, o) => t + Math.round((o.poids ?? 0) * 100), 0);
export const sommePoids = (objectifs: Pick<Objectif, "poids">[]) => centiemes(objectifs) / 100;
export const poidsComplets = (objectifs: Pick<Objectif, "poids">[]) => centiemes(objectifs) === 10_000;
export const formaterPoids = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;

/**
 * Ce qui empêche encore la soumission (vide = dossier prêt). Contrôle identique dans le navigateur et sur le serveur.
 * Parcours professionnel : seul le bilan du manager est exigé.
 */
export function obstaclesSoumission(type: TypeCampagne, s: Pick<SaisieEvaluateur, "bilan" | "noteGlobale" | "objectifs">): string[] {
  const bilan = s.bilan.trim() ? [] : ["Rédigez le bilan du manager (section 1)."];
  if (!evalueLeTravail(type)) return bilan;
  const objectifs = s.objectifs.filter((o) => !objectifVide(o));
  const n = objectifs.length;
  return [
    ...bilan,
    (n < OBJECTIFS.min || n > OBJECTIFS.max) && `Fixez ${OBJECTIFS.min} à ${OBJECTIFS.max} objectifs (${n} pour l'instant).`,
    objectifs.some((o) => o.intitule.trim().length < OBJECTIFS.intituleMin || !o.indicateur.trim() || !o.echeance || !o.poids) &&
      "Renseignez l'intitulé, l'indicateur, l'échéance et le poids de chaque objectif.",
    !poidsComplets(objectifs) && `La somme des poids doit faire 100 % (${formaterPoids(sommePoids(objectifs))} pour l'instant).`,
    s.noteGlobale === null && "Attribuez l'évaluation globale (section 5).",
  ].filter((x): x is string => typeof x === "string");
}

/* ---------- Évolution et matrice 9-box (Lot 3) ---------- */

/** Entretien signé du même collaborateur. `annee` : année de clôture de la campagne. */
export type EntretienSigne = { id: number; campagne: string; annee: number; noteGlobale: number | null };
/** `notes` : une note par entretien de l'évolution, dans le même ordre ; null si la compétence n'y a pas été évaluée. */
export type EvolutionCompetence = { id: number; libelle: string; famille: string; notes: (number | null)[] };
export type Evolution = {
  /** Du plus ancien au plus récent, dossier affiché compris s'il est signé. Parcours professionnel et évaluations ne se mêlent jamais. */
  entretiens: EntretienSigne[];
  competences: EvolutionCompetence[];
  /** Dernier entretien signé avant le dossier affiché, et ses objectifs. */
  precedent: { campagne: string; objectifs: Pick<ObjectifSuivi, "id" | "intitule" | "poids" | "statut">[] } | null;
};
/** Nombre d'entretiens signés comparés, les plus récents. */
export const EVOLUTION_MAX = 6;

/** Écart entre les deux dernières notes connues ; null s'il n'y en a pas deux. */
export function tendance(notes: (number | null)[]): number | null {
  const connues = notes.filter((n) => n !== null);
  return connues.length < 2 ? null : connues[connues.length - 1] - connues[connues.length - 2];
}

/** Niveau d'un axe de la matrice : 1 faible, 2 moyen, 3 élevé. */
export type Niveau = 1 | 2 | 3;
export const NIVEAUX: readonly Niveau[] = [1, 2, 3];
export const LIBELLES_NIVEAU: Record<Niveau, string> = { 1: "Faible", 2: "Moyen", 3: "Élevé" };
export type SeuilsPerformance = { faible_max: number; moyen_max: number };

/** Performance selon les seuils du Paramétrage : note ≤ faible_max → faible, ≤ moyen_max → moyen, au-delà → élevé. */
export const niveauPerformance = (note: number, s: SeuilsPerformance): Niveau => (note <= s.faible_max ? 1 : note <= s.moyen_max ? 2 : 3);

export type SalarieMatrice = {
  id: number;
  nom: string;
  poste: string;
  service: string;
  note: number | null;
  performance: Niveau | null;
  /** Campagne de la note retenue. */
  campagne: string | null;
  potentiel: Niveau | null;
  motif: string;
  /** Dernière modification du potentiel. */
  auteur: string | null;
  majLe: string | null;
};
export type FiltresMatrice = { service: string | null; campagne: number | null };
export type Matrice = {
  salaries: SalarieMatrice[];
  seuils: SeuilsPerformance;
  libellesPotentiel: Record<string, string>;
  services: string[];
  campagnes: { id: number; nom: string }[];
  /** Filtres réellement appliqués : une valeur inconnue dans l'URL est ignorée. */
  filtres: FiltresMatrice;
};

/** Salarié actif proposé comme évaluateur ; `encadrant` : manager, RH_ADMIN ou au moins un subordonné présent. */
export type ChoixEvaluateur = { id: number; nom: string; service: string; encadrant: boolean };
