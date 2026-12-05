/** Types et libellés partagés (serveur et navigateur) des demandes GTA. */

export const TYPES_DEMANDE = ["CP", "RTT", "TELETRAVAIL", "MALADIE", "ABSENCE_NON_REMUNEREE", "HEURES_SUP"] as const;
export type TypeDemande = (typeof TYPES_DEMANDE)[number];

export const STATUTS = ["BROUILLON", "EN_ATTENTE", "VALIDEE", "REFUSEE", "ANNULEE"] as const;
export type Statut = (typeof STATUTS)[number];

export type DemiJourneeDebut = "JOURNEE" | "APRES_MIDI";
export type DemiJourneeFin = "JOURNEE" | "MATIN";

export const LIBELLES_TYPE: Record<TypeDemande, string> = {
  CP: "Congés payés",
  RTT: "RTT",
  TELETRAVAIL: "Télétravail",
  MALADIE: "Maladie",
  ABSENCE_NON_REMUNEREE: "Absence non rémunérée",
  HEURES_SUP: "Heures supplémentaires",
};

/** Libellés courts, pour les intitulés d'alerte (38 caractères au plus). */
export const LIBELLES_COURTS: Record<TypeDemande, string> = {
  CP: "CP",
  RTT: "RTT",
  TELETRAVAIL: "Télétravail",
  MALADIE: "Maladie",
  ABSENCE_NON_REMUNEREE: "Absence non rém.",
  HEURES_SUP: "Heures sup",
};

/** Couleurs du planning, prises dans le dégradé signature. */
export const COULEURS_TYPE: Record<Exclude<TypeDemande, "HEURES_SUP">, string> = {
  CP: "#3b5ccd",
  RTT: "#6647c1",
  MALADIE: "#da4ec6",
  ABSENCE_NON_REMUNEREE: "#fe6b8f",
  TELETRAVAIL: "#ffbd62",
};

/** Regroupement affiché dans la modale « Nouvelle demande ». */
export const FAMILLES: { libelle: string; types: TypeDemande[] }[] = [
  { libelle: "Absence", types: ["CP", "RTT", "MALADIE", "ABSENCE_NON_REMUNEREE"] },
  { libelle: "Télétravail", types: ["TELETRAVAIL"] },
  { libelle: "Heures sup", types: ["HEURES_SUP"] },
];

/** Types dont le solde est contrôlé avant soumission. */
export const TYPES_DECOMPTES = ["CP", "RTT"] as const satisfies readonly TypeDemande[];

export const LIBELLES_STATUT: Record<Statut, string> = {
  BROUILLON: "Brouillon",
  EN_ATTENTE: "En attente",
  VALIDEE: "Validée",
  REFUSEE: "Refusée",
  ANNULEE: "Annulée",
};

/** Demande telle qu'affichée : dates au format « AAAA-MM-JJ », nombres déjà convertis. */
export type Demande = {
  id: number;
  type: TypeDemande;
  dateDebut: string;
  demiJourneeDebut: DemiJourneeDebut;
  dateFin: string;
  demiJourneeFin: DemiJourneeFin;
  nbJoursOuvres: number;
  nbHeures: number | null;
  statut: Statut;
  commentaire: string | null;
  motifRefus: string | null;
  creeLe: string;
};

/** Soldes réels (table centrale et compteur de récupération) et volumes encore en attente. */
export type Soldes = {
  cp: number;
  rtt: number;
  recupHeures: number;
  tauxTempsTravail: number;
  enAttente: { cp: number; rtt: number; heuresSup: number };
};

/* ---------- Espace Expert ---------- */

/** Demande en attente dans la file de validation, avec le demandeur et son manager. */
export type DemandeAValider = Demande & {
  idCollaborateur: number;
  prenom: string;
  nom: string;
  codeService: string;
  manager: string | null;
};

/** Salarié présent, avec ses soldes (planning, récapitulatif, régularisation). */
export type SalarieEquipe = {
  id: number;
  prenom: string;
  nom: string;
  codeService: string;
  cp: number;
  rtt: number;
  recup: number;
};

/** Demande d'un salarié sur le mois (planning : EN_ATTENTE et VALIDEE ; récapitulatif : VALIDEE). */
export type DemandeEquipe = Pick<
  Demande,
  "id" | "type" | "dateDebut" | "demiJourneeDebut" | "dateFin" | "demiJourneeFin" | "nbHeures" | "statut"
> & { idCollaborateur: number };

export const COMPTEURS = ["CP", "RTT", "RECUP"] as const;
export type Compteur = (typeof COMPTEURS)[number];
export const LIBELLES_COMPTEUR: Record<Compteur, string> = { CP: "Congés payés (j)", RTT: "RTT (j)", RECUP: "Récupération (h)" };

export type Regularisation = {
  id: number;
  salarie: string;
  compteur: Compteur;
  ancienne: number;
  nouvelle: number;
  motif: string;
  auteur: string | null;
  le: string;
};

/** Réponse d'une action de l'Espace Expert. */
export type EtatAction = { ok: true; message: string; jeton: number } | { ok: false; erreur: string } | null;

/** Réponse de l'action « Nouvelle demande ». */
export type EtatSoumission = { ok: true; jeton: number } | { ok: false; erreurs: string[] } | null;

export const MAX_COMMENTAIRE = 1000;
export const MAX_HEURES = 60;

const NOMBRE = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
export const formaterNombre = (n: number) => NOMBRE.format(n);
