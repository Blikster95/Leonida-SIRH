/*
 * Types, listes et libellés partagés (serveur et navigateur) du module Formation, Lot 1 – Catalogue.
 * Chaque statut s'affiche avec une icône et un libellé, jamais par la couleur seule (RGAA).
 */

/** Affiché à la place du nom quand les données du salarié ont été effacées (RGPD, art. 17 ; migration 0058). */
export const ANCIEN_SALARIE = "Ancien salarié";

export type EtatAction = { ok: true; message: string } | { ok: false; erreur: string; erreursChamps?: Record<string, string> } | null;

// --- Formations -------------------------------------------------------------------------------------
export const STATUTS_FORMATION = ["BROUILLON", "PUBLIEE", "SUSPENDUE", "ARCHIVEE"] as const;
export type StatutFormation = (typeof STATUTS_FORMATION)[number];
export const LIBELLES_STATUT_FORMATION: Record<StatutFormation, string> = {
  BROUILLON: "Brouillon",
  PUBLIEE: "Publiée",
  SUSPENDUE: "Suspendue",
  ARCHIVEE: "Archivée",
};

export const MODALITES = ["PRESENTIEL", "DISTANCIEL", "ELEARNING", "MIXTE"] as const;
export type Modalite = (typeof MODALITES)[number];
export const LIBELLES_MODALITE: Record<Modalite, string> = {
  PRESENTIEL: "Présentiel",
  DISTANCIEL: "À distance en direct",
  ELEARNING: "E-learning",
  MIXTE: "Mixte",
};

export const ORIGINES = ["INTERNE", "EXTERNE"] as const;
export type Origine = (typeof ORIGINES)[number];
export const LIBELLES_ORIGINE: Record<Origine, string> = { INTERNE: "Interne", EXTERNE: "Externe" };

export const TYPES_CONTRAT = ["CDI", "CDD", "Alternance", "Freelance", "Stage"] as const;

/** Tranches de durée du filtre (F1-04). */
export const DUREES = { court: "Jusqu’à 7 h", moyen: "De 7 h à 21 h", long: "Plus de 21 h" } as const;
export type Duree = keyof typeof DUREES;
export const TRIS = { nom: "Nom", duree: "Durée", session: "Prochaine session" } as const;
export type Tri = keyof typeof TRIS;

// --- Sessions ---------------------------------------------------------------------------------------
export type EtatSession = "OUVERTE" | "COMPLETE" | "TERMINEE" | "ANNULEE";
export const LIBELLES_ETAT_SESSION: Record<EtatSession, string> = {
  OUVERTE: "Ouverte",
  COMPLETE: "Complète",
  TERMINEE: "Terminée",
  ANNULEE: "Annulée",
};
export type Session = {
  id: number;
  dateDebut: string;
  dateFin: string;
  lieu: string | null;
  lien: string | null;
  places: number;
  placesRestantes: number;
  clotureInscriptions: string | null;
  etat: EtatSession;
  /** Date de clôture des inscriptions dépassée. */
  inscriptionsCloses: boolean;
  motifAnnulation: string | null;
};

// --- Listes paramétrables (F1-12) -------------------------------------------------------------------
export const TYPES_LISTE = ["THEME", "MODALITE", "ORGANISME", "LANGUE", "MOTIF_ANNULATION"] as const;
export type TypeListe = (typeof TYPES_LISTE)[number];
export const LIBELLES_TYPE_LISTE: Record<TypeListe, string> = {
  THEME: "Thèmes",
  MODALITE: "Modalités détaillées",
  ORGANISME: "Organismes",
  LANGUE: "Langues",
  MOTIF_ANNULATION: "Motifs d’annulation",
};
export type ElementListe = { id: number; type: TypeListe; libelle: string; actif: boolean; ordre: number };

// --- Catalogue --------------------------------------------------------------------------------------
export type FormationCarte = {
  id: number;
  reference: string;
  intitule: string;
  theme: string | null;
  certifiante: boolean;
  certifIntitule: string | null;
  origine: Origine;
  modalite: Modalite;
  dureeHeures: number | null;
  competences: string[];
  organisme: string | null;
  formateur: string | null;
  moduleInterne: boolean;
  auteur: string | null;
  prochaineSession: string | null;
  sessionOuverte: boolean;
  souhait: boolean;
  statut: StatutFormation;
};

export type FormationFiche = FormationCarte & {
  idTheme: number | null;
  idModaliteDetail: number | null;
  modaliteDetail: string | null;
  idLangue: number | null;
  idOrganisme: number | null;
  langue: string | null;
  certifOrganisme: string | null;
  certifValiditeMois: number | null;
  description: string;
  publicCible: string;
  prerequis: string;
  niveauCible: number | null;
  /** null quand l'utilisateur n'a pas le droit de voir les coûts. */
  coutParticipant: number | null;
  servicesCibles: string[];
  contratsCibles: string[];
  idAuteur: number | null;
  version: number;
  misAJourLe: string;
  sessions: Session[];
  supports: Support[];
  /** Demande en cours de l’utilisateur (hors annulée ou refusée), par session (0 = sans session). */
  mesDemandes: { idSession: number; statut: StatutInscription }[];
};

export type FiltresCatalogue = {
  q: string;
  theme: number | null;
  certifiante: "oui" | "non" | null;
  origine: Origine | null;
  modalite: Modalite | null;
  duree: Duree | null;
  competence: string | null;
  famille: string | null;
  ouverte: boolean;
  tri: Tri;
};

// --- Demandes d'inscription (fondations du Lot 2) ---------------------------------------------------
export const STATUTS_INSCRIPTION = ["TRANSMISE", "VALIDEE_MANAGER", "ACCEPTEE", "REFUSEE", "ANNULEE"] as const;
export type StatutInscription = (typeof STATUTS_INSCRIPTION)[number];
export const LIBELLES_STATUT_INSCRIPTION: Record<StatutInscription, string> = {
  TRANSMISE: "Transmise (en attente de traitement)",
  VALIDEE_MANAGER: "Validée par le manager",
  ACCEPTEE: "Acceptée",
  REFUSEE: "Refusée",
  ANNULEE: "Annulée",
};
export type DemandeInscription = {
  id: number;
  idFormation: number;
  formation: string;
  idSession: number | null;
  dateSession: string | null;
  statut: StatutInscription;
  commentaire: string | null;
  creeLe: string;
  salarie?: string;
};

// --- Propositions de modules e-learning (F1-20 à F1-32) ---------------------------------------------
export const STATUTS_PROPOSITION = [
  "BROUILLON",
  "SOUMISE",
  "VALIDEE_MANAGER",
  "EN_REALISATION",
  "CONTENU_LIVRE",
  "PUBLIEE",
  "A_COMPLETER",
  "REFUSEE",
  "CONTENU_A_CORRIGER",
  "RETIREE",
] as const;
export type StatutProposition = (typeof STATUTS_PROPOSITION)[number];
export const LIBELLES_STATUT_PROPOSITION: Record<StatutProposition, string> = {
  BROUILLON: "Brouillon",
  SOUMISE: "Soumise",
  VALIDEE_MANAGER: "Validée par le manager",
  EN_REALISATION: "En réalisation",
  CONTENU_LIVRE: "Contenu livré",
  PUBLIEE: "Publiée",
  A_COMPLETER: "À compléter",
  REFUSEE: "Refusée",
  CONTENU_A_CORRIGER: "Contenu à corriger",
  RETIREE: "Retirée",
};
/** Statuts modifiables par l'auteur (formulaire). */
export const STATUTS_PROPOSITION_MODIFIABLES: readonly StatutProposition[] = ["BROUILLON", "A_COMPLETER"];
/** Statuts « en cours » comptés dans le nombre maximal de propositions simultanées (RG-08). */
export const STATUTS_PROPOSITION_EN_COURS: readonly StatutProposition[] = [
  "SOUMISE",
  "VALIDEE_MANAGER",
  "EN_REALISATION",
  "CONTENU_LIVRE",
  "A_COMPLETER",
  "CONTENU_A_CORRIGER",
];

export const FORMATS_SUPPORT = ["VIDEO", "DOCUMENT", "PRESENTATION", "QUIZ", "MIXTE"] as const;
export type FormatSupport = (typeof FORMATS_SUPPORT)[number];
export const LIBELLES_FORMAT_SUPPORT: Record<FormatSupport, string> = {
  VIDEO: "Vidéo",
  DOCUMENT: "Document",
  PRESENTATION: "Présentation",
  QUIZ: "Quiz",
  MIXTE: "Mixte",
};

export type PropositionResume = {
  id: number;
  reference: string;
  titre: string;
  competence: string;
  niveauAtteste: number;
  statut: StatutProposition;
  auteur: string;
  /** null : auteur effacé (RGPD). */
  idAuteur: number | null;
  soumiseLe: string | null;
  derniereActionLe: string;
  enRetard: boolean;
};
export type PropositionDetail = PropositionResume & {
  objectifs: string;
  publicCible: string;
  prerequis: string;
  dureeMinutes: number | null;
  format: FormatSupport | null;
  plan: string;
  tempsPrepaEstime: number | null;
  tempsPrepaConsomme: number | null;
  evaluation: string;
  dateCible: string | null;
  complementEtape: "MANAGER" | "RH" | null;
  idValideurManager: number | null;
  valideurManager: string | null;
  commentaireManager: string | null;
  commentaireRh: string | null;
  idFormation: number | null;
};

/** Compétence au palier expert, proposée dans le formulaire (F1-22). */
export type CompetenceExpert = { competence: string; famille: string; niveau: number };

// --- Pièces jointes / supports ----------------------------------------------------------------------
export const FORMATS_FICHIER = ["PDF", "DOCX", "PPTX", "XLSX", "PNG", "JPG"] as const;
export type FormatFichier = (typeof FORMATS_FICHIER)[number];
export const MIME_FICHIER: Record<FormatFichier, string> = {
  PDF: "application/pdf",
  DOCX: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  PPTX: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  XLSX: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  PNG: "image/png",
  JPG: "image/jpeg",
};
export const EXTENSIONS_FICHIER: Record<FormatFichier, string> = {
  PDF: ".pdf",
  DOCX: ".docx",
  PPTX: ".pptx",
  XLSX: ".xlsx",
  PNG: ".png",
  JPG: ".jpg,.jpeg",
};
export type Support = { id: number; nom: string; type: string; taille: number; auteur: string | null; idAuteur: number | null; ajouteLe: string };

// --- Paramètres « À VALIDER » ------------------------------------------------------------------------
export type ParametresFormation = {
  palierExpert: number;
  /** Seuils des paliers de l'échelle 1-10 (F3-04, paramétrables et tracés). */
  seuils: Seuils;
  /** Auto-évaluation du salarié (À VALIDER, RC-18) : jamais note officielle. */
  autoEvaluation: boolean;
  maxPropositions: number;
  delaiValidationJours: number;
  propositionMaintenue: boolean;
  coutsVisiblesManagers: boolean;
  controleContenuManager: boolean;
  retentionHistoriqueMois: number;
  pjTailleMaxKo: number;
  pjFormats: FormatFichier[];
  // Lots 2 et 3
  budgetDefaut: number;
  budgetSeuilAlerte: number;
  /** À VALIDER (BS-34) : au-delà de 100 %, l’acceptation RH exige une dérogation motivée. */
  budgetDerogation: boolean;
  /** À VALIDER (BS-21) : session complète → liste d’attente (true) ou refus (false). */
  sessionCompleteAttente: boolean;
  budgetReportSolde: boolean;
  budgetServicesLecture: string[];
  rappelDebutJours: number;
  seuilEffectifMin: number;
  seuilDependance: number;
  seuilVigilance: number;
};

/** Seuils des paliers (note minimale de Confirmé, Senior et Expert), paramétrables par le service formation (F3-04). */
export type Seuils = { confirme: number; senior: number; expert: number };
export const SEUILS_DEFAUT: Seuils = { confirme: 4, senior: 6, expert: 9 };
export type LibellePalier = "Junior" | "Confirmé" | "Senior" | "Expert";
/** Repères de l'échelle de compétences sur 10 (précisions métier), selon les seuils en vigueur. */
export const paliersDe = (s: Seuils = SEUILS_DEFAUT) =>
  [
    { min: 1, max: s.confirme - 1, libelle: "Junior" as LibellePalier, detail: "notions ou pratique encadrée" },
    { min: s.confirme, max: s.senior - 1, libelle: "Confirmé" as LibellePalier, detail: "autonomie sur le périmètre courant" },
    { min: s.senior, max: s.expert - 1, libelle: "Senior" as LibellePalier, detail: "capacité à cadrer, transmettre ou piloter des sujets complexes" },
    { min: s.expert, max: 10, libelle: "Expert" as LibellePalier, detail: "référence pointue ou transverse" },
  ] as const;
export const PALIERS = paliersDe();
export const palier = (niveau: number, s: Seuils = SEUILS_DEFAUT) => paliersDe(s).find((p) => niveau >= p.min && niveau <= p.max)?.libelle ?? "";
/** « Junior 1-3 · Confirmé 4-5 · Senior 6-8 · Expert 9-10 ». */
export const echelle = (s: Seuils = SEUILS_DEFAUT) => paliersDe(s).map((x) => `${x.libelle} ${x.min}-${x.max}`).join(" · ");
/** Seuils valides : 2 ≤ Confirmé < Senior < Expert ≤ 10. */
export const seuilsValides = (s: Seuils) => [s.confirme, s.senior, s.expert].every(Number.isInteger) && s.confirme >= 2 && s.confirme < s.senior && s.senior < s.expert && s.expert <= 10;

export type EvenementHistorique = {
  id: number;
  action: string;
  auteur: string;
  ancienne: string | null;
  nouvelle: string | null;
  commentaire: string | null;
  creeLe: string;
};
