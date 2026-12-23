/*
 * Types et libellés partagés (serveur et navigateur) des Lots 2 (Besoins et suivi) et 3 (Référentiel de compétences).
 */

// --- Lot 2 : besoins ------------------------------------------------------------------------------------
export const STATUTS_BESOIN = ["BROUILLON", "SOUMIS", "VALIDE_MANAGER", "ACCEPTE", "A_COMPLETER", "REFUSE", "ANNULE"] as const;
export type StatutBesoin = (typeof STATUTS_BESOIN)[number];
export const LIBELLES_STATUT_BESOIN: Record<StatutBesoin, string> = {
  BROUILLON: "Brouillon",
  SOUMIS: "Soumis",
  VALIDE_MANAGER: "Validé par le manager",
  ACCEPTE: "Validé par les RH (accepté)",
  A_COMPLETER: "À compléter",
  REFUSE: "Refusé",
  ANNULE: "Annulé",
};
export const STATUTS_BESOIN_EN_COURS: readonly StatutBesoin[] = ["SOUMIS", "VALIDE_MANAGER", "A_COMPLETER"];

export const SOURCES_BESOIN = { MANAGER: "Manager", INSCRIPTION: "Demande d’inscription", RH: "RH", ENTRETIEN: "Entretien" } as const;
export type SourceBesoin = keyof typeof SOURCES_BESOIN;
export const MOTIFS_BESOIN = {
  MONTEE_COMPETENCE: "Montée en compétence",
  NOUVEL_OUTIL: "Nouvel outil",
  OBLIGATION: "Obligation réglementaire",
  EVOLUTION_POSTE: "Évolution de poste",
  SUITE_ENTRETIEN: "Suite à entretien",
  AUTRE: "Autre",
} as const;
export type MotifBesoin = keyof typeof MOTIFS_BESOIN;
export const PRIORITES = { FAIBLE: "Faible", NORMALE: "Normale", HAUTE: "Haute", CRITIQUE: "Critique" } as const;
export type Priorite = keyof typeof PRIORITES;

export type BesoinResume = {
  id: number;
  reference: string;
  source: SourceBesoin;
  statut: StatutBesoin;
  intitule: string;
  idFormation: number | null;
  idSession: number | null;
  dateSession: string | null;
  competence: string | null;
  priorite: Priorite;
  motif: MotifBesoin;
  demandeur: string;
  /** null : demandeur effacé (RGPD). */
  idDemandeur: number | null;
  beneficiaires: { id: number; nom: string; service: string }[];
  /** null pour les profils qui ne voient pas les coûts (RG-08). */
  coutEstime: number | null;
  soumisLe: string | null;
  creeLe: string;
  idValideurManager: number | null;
};
export type BesoinDetail = BesoinResume & {
  periode: string | null;
  justification: string;
  complementEtape: "MANAGER" | "RH" | null;
  commentaireManager: string | null;
  commentaireRh: string | null;
  valideurManager: string | null;
  horsEnveloppe: boolean;
  idCharge: number | null;
  charge: string | null;
};

// --- Lot 2 : réalisations -------------------------------------------------------------------------------
export const STATUTS_REALISATION = ["A_PLANIFIER", "PLANIFIE", "EN_COURS", "TERMINE", "ANNULE", "REPORTE"] as const;
export type StatutRealisation = (typeof STATUTS_REALISATION)[number];
export const LIBELLES_STATUT_REALISATION: Record<StatutRealisation, string> = {
  A_PLANIFIER: "À planifier",
  PLANIFIE: "Planifié",
  EN_COURS: "En cours",
  TERMINE: "Terminé",
  ANNULE: "Annulé",
  REPORTE: "Reporté",
};
/** États qui consomment l'enveloppe (RG-06). */
export const STATUTS_IMPUTES: readonly StatutRealisation[] = ["PLANIFIE", "EN_COURS", "TERMINE"];
export const PRESENCES = { PRESENT: "Présent", PARTIEL: "Présence partielle", ABSENT: "Absent" } as const;
export type Presence = keyof typeof PRESENCES;

export const NATURES_JUSTIFICATIF = { ATTESTATION: "Attestation", EMARGEMENT: "Feuille d’émargement", CERTIFICAT: "Certificat", AUTRE: "Autre justificatif" } as const;
export type NatureJustificatif = keyof typeof NATURES_JUSTIFICATIF;
export type Justificatif = { id: number; idRealisation: number; nature: NatureJustificatif; nom: string; taille: number; ajouteLe: string };

export type Realisation = {
  id: number;
  idBesoin: number | null;
  referenceBesoin: string | null;
  /** null : formation terminée d'un salarié effacé (RGPD), conservée sans identité pour les bilans et le budget. */
  idCollaborateur: number | null;
  salarie: string;
  codeService: string;
  idFormation: number | null;
  intitule: string;
  modalite: string | null;
  moduleInterne: boolean;
  idSession: number | null;
  statut: StatutRealisation;
  listeAttente: boolean;
  dateDebut: string | null;
  dateFinPrevue: string | null;
  planifieLe: string | null;
  debutLe: string | null;
  termineLe: string | null;
  annuleLe: string | null;
  motifArret: string | null;
  presence: Presence | null;
  resultat: string | null;
  certificationObtenue: boolean | null;
  /** null pour les profils qui ne voient pas les coûts. */
  coutPrevu: number | null;
  coutReel: number | null;
  horsEnveloppe: boolean;
  anneeBudget: number | null;
  dureeHeures: number | null;
};

// --- Lot 2 : budget -------------------------------------------------------------------------------------
export type EtatJauge = "NORMAL" | "ATTENTION" | "DEPASSE";
export const LIBELLES_JAUGE: Record<EtatJauge, string> = { NORMAL: "Normal", ATTENTION: "Attention", DEPASSE: "Dépassé" };
export type Enveloppe = {
  codeService: string;
  service: string;
  annee: number;
  montant: number;
  report: number;
  disponible: number;
  prevu: number;
  enCours: number;
  realise: number;
  horsEnveloppe: number;
  consomme: number;
  solde: number;
  pourcentage: number;
  etat: EtatJauge;
};

// --- Lot 3 : compétences --------------------------------------------------------------------------------
export const SOURCES_NOTE = {
  ENTRETIEN_ANNUEL: "Entretien annuel",
  ENTRETIEN_PRO: "Entretien professionnel",
  FORMATION: "Formation",
  CORRECTION: "Correction",
  AJOUT: "Ajout d’une compétence",
} as const;
export type SourceNote = keyof typeof SOURCES_NOTE;
export const LIBELLES_SOURCE_OFFICIELLE: Record<string, string> = {
  ...SOURCES_NOTE,
  REPRISE_DEMO: "Reprise (démonstration)",
  RETOUR_ARRIERE: "Retour à une note antérieure",
  MANAGER: "Manager",
  EVALUATION: "Évaluation",
  AUTO_EVALUATION: "Auto-évaluation",
};

export const STATUTS_NOTE = ["EN_ATTENTE_MANAGER", "EN_ATTENTE_RH", "VALIDEE", "REFUSEE", "A_COMPLETER", "ANNULEE"] as const;
export type StatutNote = (typeof STATUTS_NOTE)[number];
export const LIBELLES_STATUT_NOTE: Record<StatutNote, string> = {
  EN_ATTENTE_MANAGER: "En attente du manager",
  EN_ATTENTE_RH: "En attente de validation RH",
  VALIDEE: "Validée",
  REFUSEE: "Refusée",
  A_COMPLETER: "À compléter",
  ANNULEE: "Annulée",
};

/** Note d'un salarié sur une compétence (ligne du tableau salariés × compétences, F3-20). */
export type LigneNote = {
  idCollaborateur: number;
  salarie: string;
  codeService: string;
  service: string;
  idManager: number | null;
  manager: string | null;
  contrat: string;
  competence: string;
  famille: string;
  /** Note officielle (validée) ; null si seule une proposition existe. */
  note: number | null;
  dateNote: string | null;
  source: string | null;
  /** Proposition en cours (F3-14) : la note officielle reste en vigueur. */
  enAttente: { id: number; nouvelle: number; statut: StatutNote } | null;
  /** Niveau attendu pour le service du salarié (F3-42, indicatif) ; écart = note - attendu. */
  attendu: number | null;
  ecart: number | null;
  /** Auto-évaluation du salarié (À VALIDER) : information, jamais note officielle. */
  autoEvaluation: number | null;
};
export type NiveauAttendu = { codeService: string; service: string; competence: string; famille: string; niveau: number; modifieLe: string };

export type DemandeNote = {
  id: number;
  idCollaborateur: number;
  salarie: string;
  competence: string;
  ancienne: number | null;
  nouvelle: number;
  source: SourceNote;
  motif: string;
  commentaire: string | null;
  statut: StatutNote;
  auteur: string;
  /** null : auteur effacé (RGPD). */
  idAuteur: number | null;
  idValideurManager: number | null;
  commentaireValidation: string | null;
  creeLe: string;
};

export type PointHistorique = { date: string; ancienne: number | null; nouvelle: number | null; source: string; motif: string | null; auteur: string | null; valideurs: string | null };

export type CompetenceRef = { competence: string; famille: string; definition: string; actif: boolean; fusionneeDans: string | null; notes: number; experts: number; moyenne: number | null };
export type FamilleRef = { libelle: string; actif: boolean; ordre: number; competences: number };

export type EtatCouverture = "NORMAL" | "VIGILANCE" | "DEPENDANCE";
export const LIBELLES_COUVERTURE: Record<EtatCouverture, string> = { NORMAL: "Normal", VIGILANCE: "Vigilance (peu couverte)", DEPENDANCE: "Dépendance" };
