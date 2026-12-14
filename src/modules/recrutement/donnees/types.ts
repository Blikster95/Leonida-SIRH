/*
 * Types et listes normalisées du module Recrutement, partagés serveur / navigateur (aucun accès base ici).
 * Les codes reprennent les contraintes de `supabase/migrations/0023_recrutement_cooptation.sql`.
 */

export const TYPES_CONTRAT = ["CDI", "CDD", "Alternance", "Freelance", "Stage"] as const;
export type TypeContrat = (typeof TYPES_CONTRAT)[number];

/** Statuts d'une offre (Lot 2). Seule une offre PUBLIEE peut être ouverte à la cooptation. */
export const STATUTS_OFFRE = ["BROUILLON", "PUBLIEE", "SUSPENDUE", "CLOTUREE"] as const;
export type StatutOffre = (typeof STATUTS_OFFRE)[number];
export const LIBELLES_STATUT_OFFRE: Record<StatutOffre, string> = {
  BROUILLON: "Brouillon",
  PUBLIEE: "Publiée",
  SUSPENDUE: "Suspendue",
  CLOTUREE: "Clôturée",
};

/**
 * Statuts d'une cooptation (EB § 6.1, corrigé par la recette C-35) : une seule liste, saisie en une fois.
 * « Retenue » = recrutement abouti (L1-G09). Visibles du profil recrutement et du manager du poste seulement :
 * le salarié à l'origine ne voit que « En cours » ou « Terminée » (archive).
 */
export const STATUTS_COOPTATION = ["RECUE", "ETUDIEE", "RETENUE", "NON_RETENUE"] as const;
export type StatutCooptation = (typeof STATUTS_COOPTATION)[number];
export const LIBELLES_STATUT: Record<StatutCooptation, string> = {
  RECUE: "Reçue",
  ETUDIEE: "Étudiée",
  RETENUE: "Retenue",
  NON_RETENUE: "Non retenue",
};

/** Côté salarié, une cooptation Retenue ou Non retenue est simplement « Recrutement clôturé ». */
export const LIBELLE_CLOTURE_SALARIE = "Recrutement clôturé";

/** Statuts finaux (recrutement clôturé) : la cooptation passe dans les archives (recette C-09 / C-10), des deux côtés. */
export const STATUTS_ARCHIVE: readonly StatutCooptation[] = ["RETENUE", "NON_RETENUE"];
export const estArchivee = (s: StatutCooptation) => STATUTS_ARCHIVE.includes(s);

/** Types de prime : par contrat, ou majorée pour un poste de manager. */
export type ClePrime = TypeContrat | "MANAGER";

/** Montant de la prime par personne (cooptant et coopté) ; `null` = pas de prime pour ce poste. */
export const montantPrime = (o: { typeContrat: TypeContrat; posteManager: boolean }, montants: Record<ClePrime, number | null>) =>
  (o.posteManager ? montants.MANAGER : null) ?? montants[o.typeContrat] ?? null;

export const formaterEuros = (n: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

/**
 * Parcours d'une candidature (Lot 2, L2-C04), dans l'ordre. Entretien complémentaire facultatif ;
 * FINALISEE et REFUSEE clôturent le processus. Codes figés par la migration 0026.
 */
export const STATUTS_CANDIDATURE = [
  "RECUE",
  "PRESELECTION",
  "ENTRETIEN_RH",
  "ENTRETIEN_MANAGER",
  "ENTRETIEN_COMPLEMENTAIRE",
  "DECISION",
  "PROPOSITION",
  "FINALISEE",
  "REFUSEE",
] as const;
export type StatutCandidature = (typeof STATUTS_CANDIDATURE)[number];
export const LIBELLES_STATUT_CANDIDATURE: Record<StatutCandidature, string> = {
  RECUE: "Candidature reçue",
  PRESELECTION: "Présélection RH",
  ENTRETIEN_RH: "Entretien RH",
  ENTRETIEN_MANAGER: "Entretien manager",
  ENTRETIEN_COMPLEMENTAIRE: "Entretien complémentaire",
  DECISION: "Décision finale",
  PROPOSITION: "Proposition d’embauche",
  FINALISEE: "Recrutement finalisé",
  REFUSEE: "Candidature refusée",
};
/** Étapes en cours (colonnes du parcours) et étapes de clôture. */
export const ETAPES_EN_COURS = STATUTS_CANDIDATURE.filter((s) => s !== "FINALISEE" && s !== "REFUSEE");
export const estCloturee = (s: StatutCandidature) => s === "FINALISEE" || s === "REFUSEE";

export const FORMATS_CV = ["PDF", "DOCX"] as const;
export type FormatCv = (typeof FORMATS_CV)[number];
export const MIME_CV: Record<FormatCv, string> = {
  PDF: "application/pdf",
  DOCX: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/** Paramètres « À VALIDER » de l'EB, relus en base (`recrutement_parametres`). */
export type Parametres = {
  relations: string[];
  commentaireObligatoire: boolean;
  cvTailleMaxKo: number;
  cvFormats: FormatCv[];
  retentionMois: number;
  perimetreCharge: "GLOBAL" | "PORTEFEUILLE";
  informationCoopte: string;
  definitionsStatuts: Record<StatutCooptation, string>;
  /** Prime de cooptation par personne (cooptant et coopté), selon le contrat ou un poste de manager. */
  primeMontants: Record<ClePrime, number | null>;
  /** Point d'attention : rien n'est versé avant la validation de la période d'essai. */
  primeMention: string;
};

/** Offre vue par un salarié (écran salarié) : aucune donnée interne (chargé, manager, historique). */
export type OffreSalarie = {
  id: number;
  reference: string;
  intitule: string;
  codeService: string;
  lieu: string;
  typeContrat: TypeContrat;
  missions: string;
  competences: string[];
  cooptationFin: string | null;
  posteManager: boolean;
  /** Prime par personne (cooptant et coopté), `null` si le poste n'en prévoit pas. */
  primeMontant: number | null;
};

/** Offre vue par le profil recrutement (écran production). */
export type OffreProduction = OffreSalarie & {
  statut: StatutOffre;
  ouverteCooptation: boolean;
  /** Ouverte ET visible aujourd'hui (statut publié, dans la période). */
  visibleSalaries: boolean;
  cooptationDebut: string | null;
  idCharge: number | null;
  nomCharge: string | null;
  idManager: number | null;
  nomManager: string | null;
  primeEligible: boolean;
  primeMontantPrevu: number | null;
  nbCooptations: number;
  nbATraiter: number;
};

/**
 * Ligne de « Mes cooptations » : ni statut, ni évaluation, ni motif (recette C-35). Seul l'état
 * « en cours » / « terminée » est connu, pour ranger la cooptation dans les archives.
 */
export type MaCooptation = {
  id: number;
  idOffre: number;
  intituleOffre: string;
  candidat: string;
  deposeLe: string;
  archivee: boolean;
};

/** Suivi des cooptations d'une offre par son manager : statut visible, rien de confidentiel. */
export type CooptationEquipe = {
  id: number;
  intituleOffre: string;
  candidat: string;
  coopteur: string;
  deposeLe: string;
  statut: StatutCooptation;
};

/** Cooptation vue par le profil recrutement. */
export type CooptationProduction = {
  id: number;
  idOffre: number;
  referenceOffre: string;
  intituleOffre: string;
  offreVisible: boolean;
  coopteur: { id: number; prenom: string; nom: string; codeService: string };
  candidat: { prenom: string; nom: string; email: string; telephone: string | null; linkedin: string | null };
  relation: string;
  relationPrecision: string | null;
  motivation: string;
  commentaire: string;
  statut: StatutCooptation;
  evaluation: string | null;
  motifRefus: string | null;
  /** Dernier message de décision finale envoyé au salarié à l'origine. */
  messageCoopteur: string | null;
  messageEnvoyeLe: string | null;
  idCandidature: number | null;
  dejaCandidat: boolean;
  dejaCoopte: boolean;
  aUnCv: boolean;
  offreEligiblePrime: boolean;
  primeMontant: number | null;
  datePrisePoste: string | null;
  informationAttestee: boolean;
  deposeLe: string;
  dernierContactLe: string;
  conserverJusquau: string;
  anonymisee: boolean;
};

export type EvenementHistorique = {
  id: number;
  action: string;
  auteur: string;
  ancienneValeur: string | null;
  nouvelleValeur: string | null;
  commentaire: string | null;
  creeLe: string;
};

export type CandidatureResume = {
  id: number;
  referenceOffre: string | null;
  intituleOffre: string | null;
  candidat: string;
  source: string;
  coopteur: string | null;
  idCooptation: number | null;
  statut: StatutCandidature;
  creeLe: string;
};

/** Ligne de l'export Excel / CSV (L1-G10) : données utiles à une future prime, sans calcul. */
export type LigneExport = {
  id: number;
  deposeLe: string;
  referenceOffre: string;
  intituleOffre: string;
  service: string;
  matriculeCoopteur: number;
  coopteur: string;
  candidat: string;
  emailCandidat: string;
  relation: string;
  statut: string;
  idCandidature: number | null;
  offreEligiblePrime: boolean;
  /** Montant par personne figé au dépôt (information, aucun calcul ni paiement). */
  primeMontant: number | null;
  datePrisePoste: string | null;
};

/** Retour d'une action serveur. */
export type EtatAction = { ok: true; message: string } | { ok: false; erreur: string } | null;

/** Retour du dépôt d'une cooptation : erreurs par champ pour l'affichage en ligne. */
export type EtatDepot =
  | { ok: true; message: string; idCooptation: number }
  | { ok: false; erreur: string; erreursChamps?: Partial<Record<ChampCooptation, string>> }
  | null;

export type ChampCooptation =
  | "idOffre"
  | "nom"
  | "prenom"
  | "email"
  | "telephone"
  | "linkedin"
  | "relation"
  | "relationPrecision"
  | "motivation"
  | "commentaire"
  | "cv"
  | "information";
