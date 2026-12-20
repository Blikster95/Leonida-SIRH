/*
 * Types et listes normalisées du Lot 2 (Pilotage du recrutement), partagés serveur / navigateur.
 * Codes figés par `supabase/migrations/0026_recrutement_pilotage.sql`.
 */
import type { StatutCandidature, StatutOffre, TypeContrat } from "./types";

// ------------------------------------------------------------------------------------------------
// Demandes de recrutement (EB § 6).
// ------------------------------------------------------------------------------------------------

export const STATUTS_DEMANDE = ["BROUILLON", "SOUMISE", "EN_ATTENTE_VALIDATION", "ANALYSE_RH", "VALIDEE", "REFUSEE", "COMPLEMENT"] as const;
export type StatutDemande = (typeof STATUTS_DEMANDE)[number];
export const LIBELLES_STATUT_DEMANDE: Record<StatutDemande, string> = {
  BROUILLON: "Brouillon",
  SOUMISE: "Soumise",
  EN_ATTENTE_VALIDATION: "En attente de validation",
  ANALYSE_RH: "En cours d’analyse RH",
  VALIDEE: "Validée",
  REFUSEE: "Refusée",
  COMPLEMENT: "En attente de complément",
};
/** Demandes que l'équipe RH doit encore traiter. */
export const STATUTS_DEMANDE_A_TRAITER: readonly StatutDemande[] = ["SOUMISE", "EN_ATTENTE_VALIDATION", "ANALYSE_RH"];
/** Demandes que le manager peut modifier puis (re)envoyer. */
export const STATUTS_DEMANDE_MODIFIABLES: readonly StatutDemande[] = ["BROUILLON", "COMPLEMENT", "REFUSEE"];

export const MOTIFS_DEMANDE = ["CREATION", "REMPLACEMENT", "ACCROISSEMENT", "AUTRE"] as const;
export type MotifDemande = (typeof MOTIFS_DEMANDE)[number];
export const LIBELLES_MOTIF: Record<MotifDemande, string> = {
  CREATION: "Création de poste",
  REMPLACEMENT: "Remplacement",
  ACCROISSEMENT: "Accroissement d’activité",
  AUTRE: "Autre",
};

export const PRIORITES = ["BASSE", "NORMALE", "HAUTE", "URGENTE"] as const;
export type Priorite = (typeof PRIORITES)[number];
export const LIBELLES_PRIORITE: Record<Priorite, string> = { BASSE: "Basse", NORMALE: "Normale", HAUTE: "Haute", URGENTE: "Urgente" };

export const NIVEAUX_EXPERIENCE = ["DEBUTANT", "JUNIOR", "CONFIRME", "SENIOR", "EXPERT"] as const;
export type NiveauExperience = (typeof NIVEAUX_EXPERIENCE)[number];
export const LIBELLES_EXPERIENCE: Record<NiveauExperience, string> = {
  DEBUTANT: "Débutant (moins d’un an)",
  JUNIOR: "Junior (1 à 3 ans)",
  CONFIRME: "Confirmé (3 à 7 ans)",
  SENIOR: "Senior (plus de 7 ans)",
  EXPERT: "Expert",
};

/** Saisie du formulaire de demande (tous les champs en texte, tels que saisis). */
export type SaisieDemande = {
  intitule: string;
  idManagerEquipe: string;
  codeService: string;
  lieu: string;
  typeContrat: string;
  nbPostes: string;
  motif: string;
  motifPrecision: string;
  datePrisePoste: string;
  missions: string;
  competences: string[];
  qualifications: string;
  niveauExperience: string;
  priorite: string;
  justification: string;
  informations: string;
};
export type ChampDemande = keyof SaisieDemande;

export type EtatFormulaireDemande =
  | { ok: true; message: string; idDemande: number; envoyee: boolean }
  | { ok: false; erreur: string; erreursChamps?: Partial<Record<ChampDemande, string>> }
  | null;

export type DemandeResume = {
  id: number;
  reference: string;
  intitule: string;
  codeService: string;
  typeContrat: TypeContrat;
  nbPostes: number;
  priorite: Priorite;
  statut: StatutDemande;
  idDemandeur: number;
  demandeur: string;
  idManagerEquipe: number;
  managerEquipe: string;
  charge: string | null;
  creeLe: string;
  soumiseLe: string | null;
  derniereActionLe: string;
  /** Jours depuis la dernière action (ancienneté, retard). */
  joursSansAction: number;
  enRetard: boolean;
  idOffre: number | null;
};

export type DemandeDetail = DemandeResume & {
  lieu: string;
  motif: MotifDemande;
  motifPrecision: string | null;
  datePrisePoste: string | null;
  missions: string;
  competences: string[];
  qualifications: string;
  niveauExperience: NiveauExperience | null;
  justification: string;
  informations: string;
  commentaireRh: string | null;
  reponseManager: string | null;
  idCharge: number | null;
  decideeLe: string | null;
  decideur: string | null;
  offres: { id: number; reference: string; statut: StatutOffre }[];
};

// ------------------------------------------------------------------------------------------------
// Processus et suivi manager.
// ------------------------------------------------------------------------------------------------

/** Ligne d'un recrutement (processus) : demande validée et/ou offre, avec l'état des candidatures. */
export type Processus = {
  cle: string;
  idDemande: number | null;
  referenceDemande: string | null;
  idOffre: number | null;
  referenceOffre: string | null;
  intitule: string;
  codeService: string;
  idManager: number | null;
  manager: string | null;
  charge: string | null;
  statutDemande: StatutDemande | null;
  statutOffre: StatutOffre | null;
  priorite: Priorite;
  creeLe: string;
  derniereActionLe: string;
  joursSansAction: number;
  enRetard: boolean;
  nbCandidatures: number;
  nbEnCours: number;
  nbFinalisees: number;
  /** Étape la plus avancée atteinte par une candidature en cours. */
  etape: string;
  /** Prochaine action attendue (libellé), et si elle revient au manager connecté. */
  prochaineAction: string;
  actionManager: boolean;
};

export type FiltresDemandes = {
  service: string | null;
  manager: number | null;
  statut: StatutDemande | null;
  priorite: Priorite | null;
  du: string | null;
  au: string | null;
};

// ------------------------------------------------------------------------------------------------
// Candidatures (L2-C).
// ------------------------------------------------------------------------------------------------

export const SOURCES_CANDIDATURE = ["SITE_CARRIERE", "PLATEFORME", "COOPTATION", "MANUELLE"] as const;
export type SourceCandidature = (typeof SOURCES_CANDIDATURE)[number];
export const LIBELLES_SOURCE: Record<SourceCandidature, string> = {
  SITE_CARRIERE: "Site carrière",
  PLATEFORME: "Plateforme externe",
  COOPTATION: "Cooptation",
  MANUELLE: "Saisie manuelle",
};

/** Origine des données (RGPD) : fournies par la personne (art. 13), ou obtenues autrement (art. 14). */
export const ORIGINES_DONNEES = ["CANDIDAT", "TIERS"] as const;
export type OrigineDonnees = (typeof ORIGINES_DONNEES)[number];
export const LIBELLES_ORIGINE: Record<OrigineDonnees, string> = {
  CANDIDAT: "Fournies par la personne (art. 13)",
  TIERS: "Obtenues par un tiers ou une recherche (art. 14)",
};
export const MOYENS_INFORMATION = ["EMAIL", "FORMULAIRE", "ORAL", "COURRIER"] as const;
export type MoyenInformation = (typeof MOYENS_INFORMATION)[number];
export const LIBELLES_MOYEN: Record<MoyenInformation, string> = { EMAIL: "E-mail", FORMULAIRE: "Formulaire ou annonce", ORAL: "Oral", COURRIER: "Courrier" };

export type CandidatureListe = {
  id: number;
  idOffre: number | null;
  referenceOffre: string | null;
  intituleOffre: string | null;
  codeService: string | null;
  candidat: string;
  email: string;
  source: SourceCandidature;
  plateforme: string | null;
  coopteur: string | null;
  statut: StatutCandidature;
  creeLe: string;
  etapeChangeeLe: string;
  joursSansAction: number;
  enAttente: boolean;
  doublon: boolean;
  prochainEntretien: string | null;
};

export const TYPES_DOCUMENT = ["CV", "LETTRE", "AUTRE"] as const;
export type TypeDocument = (typeof TYPES_DOCUMENT)[number];
export const LIBELLES_DOCUMENT: Record<TypeDocument, string> = { CV: "CV", LETTRE: "Lettre de motivation", AUTRE: "Autre document" };

export type DocumentCandidature = { id: number; type: TypeDocument; nom: string; ajouteLe: string; auteur: string | null };
export type NoteCandidature = { id: number; type: "COMMENTAIRE" | "ECHANGE"; contenu: string; auteur: string; creeLe: string };

export const TYPES_ENTRETIEN = ["RH", "MANAGER", "COMPLEMENTAIRE"] as const;
export type TypeEntretien = (typeof TYPES_ENTRETIEN)[number];
export const LIBELLES_ENTRETIEN: Record<TypeEntretien, string> = { RH: "Entretien RH", MANAGER: "Entretien manager", COMPLEMENTAIRE: "Entretien complémentaire" };

export const MODALITES = ["SUR_SITE", "VISIO", "TELEPHONE"] as const;
export type Modalite = (typeof MODALITES)[number];
export const LIBELLES_MODALITE: Record<Modalite, string> = { SUR_SITE: "Sur site", VISIO: "Visioconférence", TELEPHONE: "Téléphone" };

export const AVIS = ["FAVORABLE", "RESERVE", "DEFAVORABLE"] as const;
export type Avis = (typeof AVIS)[number];
export const LIBELLES_AVIS: Record<Avis, string> = { FAVORABLE: "Favorable", RESERVE: "Réservé", DEFAVORABLE: "Défavorable" };

export type Intervenant = { id: number; nom: string; avis: Avis | null; evaluation: string | null; saisiLe: string | null };

export type Entretien = {
  id: number;
  idCandidature: number;
  type: TypeEntretien;
  debut: string;
  dureeMinutes: number;
  modalite: Modalite;
  lieu: string;
  statut: "PROGRAMME" | "REALISE" | "ANNULE";
  compteRendu: string | null;
  intervenants: Intervenant[];
};

/** Fiche complète (profil recrutement). Les champs confidentiels sont absents de la vue manager. */
export type CandidatureFiche = CandidatureListe & {
  nom: string;
  prenom: string;
  telephone: string | null;
  linkedin: string | null;
  idCooptation: number | null;
  idCharge: number | null;
  idManagerPoste: number | null;
  motifRefusCode: string | null;
  motifRefus: string | null;
  datePrisePoste: string | null;
  informationAttestee: boolean;
  origineDonnees: OrigineDonnees | null;
  informationLe: string | null;
  informationMoyen: MoyenInformation | null;
  /** Art. 14 : un mois au plus après la collecte. */
  informationLimite: string;
  /** Anonymisation automatique le lendemain de cette date. */
  conserverJusquau: string;
  decisionValideeLe: string | null;
  decisionValideePar: string | null;
  fusionneeDans: number | null;
  anonymisee: boolean;
  doublons: { id: number; candidat: string; intituleOffre: string | null; statut: StatutCandidature }[];
  documents: DocumentCandidature[];
  notes: NoteCandidature[];
  entretiens: Entretien[];
};

/** Vue limitée du manager (L2-M06) : jamais de commentaires internes, d'évaluations ni de motif de refus. */
export type CandidatureManager = Pick<
  CandidatureListe,
  "id" | "idOffre" | "intituleOffre" | "candidat" | "source" | "statut" | "creeLe" | "prochainEntretien"
> & {
  email: string | null;
  telephone: string | null;
  linkedin: string | null;
  documents: DocumentCandidature[];
  entretiens: (Omit<Entretien, "compteRendu" | "intervenants"> & { monAvis: Avis | null; monEvaluation: string | null; jeSuisIntervenant: boolean })[];
};

// ------------------------------------------------------------------------------------------------
// Offres (L2-O).
// ------------------------------------------------------------------------------------------------

export type OffreFiche = {
  id: number;
  reference: string;
  intitule: string;
  codeService: string;
  lieu: string;
  typeContrat: TypeContrat;
  missions: string;
  competences: string[];
  descriptionEntreprise: string;
  descriptionService: string;
  profilRecherche: string;
  remuneration: string;
  datePublication: string | null;
  dateCloture: string | null;
  statut: StatutOffre;
  idCharge: number | null;
  charge: string | null;
  idManager: number | null;
  manager: string | null;
  posteManager: boolean;
  idDemande: number | null;
  referenceDemande: string | null;
  exceptionSansDemande: boolean;
  exceptionMotif: string | null;
  exceptionPar: string | null;
  diffusionSalaries: boolean;
  diffusionSiteCarriere: boolean;
  diffusionPlateformes: string[];
  ouverteCooptation: boolean;
  cooptationDebut: string | null;
  cooptationFin: string | null;
  nbCandidatures: number;
  nbCooptations: number;
};

// ------------------------------------------------------------------------------------------------
// Tableau de bord (L2-T).
// ------------------------------------------------------------------------------------------------

export type FiltresTableau = { du: string | null; au: string | null; service: string | null; charge: number | null; statut: StatutOffre | null };

export type Indicateurs = {
  demandes: number;
  demandesEnAttente: number;
  postesOuverts: number;
  offresPubliees: number;
  candidatures: number;
  parSource: Record<SourceCandidature, number>;
  finalises: number;
  abandonnes: number;
  cooptations: number;
  recrutementsCooptation: number;
  delaiMoyenJours: number | null;
  parService: { code: string; offres: number; candidatures: number; finalises: number }[];
  parContrat: { contrat: TypeContrat; offres: number; candidatures: number }[];
  parEtape: Record<StatutCandidature, number>;
};

// ------------------------------------------------------------------------------------------------
// Paramètres « À VALIDER » du Lot 2.
// ------------------------------------------------------------------------------------------------

export type ParametresPilotage = {
  circuitValidation: "RH" | "RESPONSABLE_RH";
  accesManagerCandidatures: "AUCUN" | "LIMITE";
  avisManagerEntretien: boolean;
  seuilDemandeJours: number;
  seuilProcessusJours: number;
  retentionCandidaturesMois: number;
  informationCandidat: string;
  motifsRefus: string[];
  /** Pièces jointes (demandes, offres, candidatures) : taille maximale, nombre par objet, formats. */
  pjTailleMaxKo: number;
  pjMaxParObjet: number;
  pjFormats: FormatPieceJointe[];
};

/** Pièces jointes : formats reconnus sur le contenu réel du fichier. */
export const FORMATS_PIECE_JOINTE = ["PDF", "DOCX", "XLSX", "PNG", "JPG"] as const;
export type FormatPieceJointe = (typeof FORMATS_PIECE_JOINTE)[number];
export const MIME_PIECE_JOINTE: Record<FormatPieceJointe, string> = {
  PDF: "application/pdf",
  DOCX: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  XLSX: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  PNG: "image/png",
  JPG: "image/jpeg",
};
export const EXTENSIONS_PIECE_JOINTE: Record<FormatPieceJointe, string> = { PDF: ".pdf", DOCX: ".docx", XLSX: ".xlsx", PNG: ".png", JPG: ".jpg,.jpeg" };
/** Pièce jointe listée (sans son contenu). */
export type PieceJointe = { id: number; nom: string; type: string; taille: number; auteur: string | null; idAuteur: number | null; ajouteLe: string };

/** Résultat de la recherche (L2-N05), selon les droits. */
export type ResultatRecherche = { type: "DEMANDE" | "OFFRE" | "CANDIDATURE"; id: number; libelle: string; detail: string; href: string };

/** Plateformes externes préparées pour la diffusion (aucun connecteur existant : simple intention de diffusion). */
export const PLATEFORMES_DIFFUSION = ["LinkedIn", "Indeed", "Welcome to the Jungle", "APEC", "France Travail"] as const;
