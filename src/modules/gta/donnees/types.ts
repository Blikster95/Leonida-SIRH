/** Types et libellés partagés (serveur et navigateur) des demandes GTA. */

/*
 * Motifs de demande. Codes historiques conservés (lignes déjà en base) : MALADIE = « Arrêt de travail »,
 * ABSENCE_NON_REMUNEREE = « Congé sans solde ». HEURES_SUP n'est pas un motif d'absence : c'est une déclaration.
 * PREAVIS : présence posée par la sortie d'un salarié (`preavis.ts`), jamais demandée ni annulée par lui.
 */
export const TYPES_DEMANDE = [
  "CP",
  "RTT",
  "CET",
  "RECUPERATION",
  "REPOS_COMPENSATEUR",
  "RCE",
  "MARIAGE_SALARIE",
  "MARIAGE_FAMILLE",
  "DECES_FAMILLE",
  "ENFANT_MALADE",
  "PROCHE_AIDANT",
  "ACCORD_HANDICAP",
  "CONTRAT_ECOLE",
  "FORMATION_PAYEE",
  "BILAN_COMPETENCES",
  "TELETRAVAIL",
  "MALADIE",
  "ABSENCE_REMUNEREE",
  "ABSENCE_NON_REMUNEREE",
  "GARDE_NATIONALE_PAYEE",
  "GARDE_NATIONALE_NON_PAYEE",
  "FORMATION_POMPIER",
  "CONGE_SABBATIQUE",
  "HEURES_SUP",
  "PREAVIS",
] as const;
export type TypeDemande = (typeof TYPES_DEMANDE)[number];

export const STATUTS = ["BROUILLON", "EN_ATTENTE", "VALIDEE", "REFUSEE", "ANNULEE"] as const;
export type Statut = (typeof STATUTS)[number];

export type DemiJourneeDebut = "JOURNEE" | "APRES_MIDI";
export type DemiJourneeFin = "JOURNEE" | "MATIN";

export const LIBELLES_TYPE: Record<TypeDemande, string> = {
  CP: "Congés Payés (CP)",
  RTT: "RTT / Jours de repos (JDR)",
  CET: "Congé CET",
  RECUPERATION: "Récupération",
  REPOS_COMPENSATEUR: "Repos compensateur",
  RCE: "Repos compensateur équivalent (RCE)",
  MARIAGE_SALARIE: "Congé mariage du salarié",
  MARIAGE_FAMILLE: "Congé mariage membre de la famille",
  DECES_FAMILLE: "Congé décès événement familial (2j/3j)",
  ENFANT_MALADE: "Congé enfant malade",
  PROCHE_AIDANT: "Absence proche aidant",
  ACCORD_HANDICAP: "Absence accord handicap",
  CONTRAT_ECOLE: "Contrat école (Alternants)",
  FORMATION_PAYEE: "Formation payée",
  BILAN_COMPETENCES: "Bilan de compétences",
  TELETRAVAIL: "Télétravail",
  MALADIE: "Arrêt de travail",
  ABSENCE_REMUNEREE: "Absence rémunérée",
  ABSENCE_NON_REMUNEREE: "Congé sans solde",
  GARDE_NATIONALE_PAYEE: "Garde nationale payée",
  GARDE_NATIONALE_NON_PAYEE: "Garde nationale non payée",
  FORMATION_POMPIER: "Formation pompier volontaire",
  CONGE_SABBATIQUE: "Congé sabbatique",
  HEURES_SUP: "Heures supplémentaires",
  PREAVIS: "Préavis en cours",
};

/** Libellés courts, pour les intitulés d'alerte (38 caractères au plus : 20 au plus ici). */
export const LIBELLES_COURTS: Record<TypeDemande, string> = {
  CP: "CP",
  RTT: "RTT / JDR",
  CET: "CET",
  RECUPERATION: "Récupération",
  REPOS_COMPENSATEUR: "Repos compensateur",
  RCE: "RCE",
  MARIAGE_SALARIE: "Mariage",
  MARIAGE_FAMILLE: "Mariage famille",
  DECES_FAMILLE: "Congé décès",
  ENFANT_MALADE: "Enfant malade",
  PROCHE_AIDANT: "Proche aidant",
  ACCORD_HANDICAP: "Accord handicap",
  CONTRAT_ECOLE: "Contrat école",
  FORMATION_PAYEE: "Formation payée",
  BILAN_COMPETENCES: "Bilan compétences",
  TELETRAVAIL: "Télétravail",
  MALADIE: "Arrêt de travail",
  ABSENCE_REMUNEREE: "Absence rémunérée",
  ABSENCE_NON_REMUNEREE: "Sans solde",
  GARDE_NATIONALE_PAYEE: "Garde nationale",
  GARDE_NATIONALE_NON_PAYEE: "Garde nat. non payée",
  FORMATION_POMPIER: "Formation pompier",
  CONGE_SABBATIQUE: "Congé sabbatique",
  HEURES_SUP: "Heures sup",
  PREAVIS: "Préavis en cours",
};

/** Couleurs du planning (légende), prises dans le dégradé signature. */
export const COULEURS_TYPE = {
  CP: "#3b5ccd",
  RTT: "#6647c1",
  MALADIE: "#da4ec6",
  ABSENCE_NON_REMUNEREE: "#fe6b8f",
  TELETRAVAIL: "#ffbd62",
  PREAVIS: "#1f7f7b",
} as const satisfies Partial<Record<TypeDemande, string>>;

/** Justificatif : masqué, facultatif ou obligatoire selon le motif. */
export type Justificatif = "AUCUN" | "FACULTATIF" | "OBLIGATOIRE";

export type CleCategorie = "PRESENCE" | "COMPTEURS" | "FAMILLE" | "FORMATION" | "DIVERS";

/** Nature d'une demande : présence (télétravail, heures sup, préavis) ou absence (les 4 catégories). */
export type Nature = "PRESENCE" | "ABSENCE";
export const LIBELLES_NATURE: Record<Nature, string> = { PRESENCE: "Présence & Activité", ABSENCE: "Absence" };

/** Catégories de la modale « Nouvelle demande » : « Présence & Activité », puis les 4 catégories d'absence. */
export const CATEGORIES: {
  cle: CleCategorie;
  nature: Nature;
  libelle: string;
  couleur: string;
  justificatif: Justificatif;
  types: TypeDemande[];
}[] = [
  {
    cle: "PRESENCE",
    nature: "PRESENCE",
    libelle: "Présence & Activité",
    couleur: "#ffbd62",
    justificatif: "AUCUN",
    types: ["TELETRAVAIL", "HEURES_SUP", "PREAVIS"],
  },
  {
    cle: "COMPTEURS",
    nature: "ABSENCE",
    libelle: "Compteurs & Repos",
    couleur: "#3b5ccd",
    justificatif: "AUCUN",
    types: ["CP", "RTT", "CET", "RECUPERATION", "REPOS_COMPENSATEUR", "RCE"],
  },
  {
    cle: "FAMILLE",
    nature: "ABSENCE",
    libelle: "Événements familiaux & Sociaux",
    couleur: "#da4ec6",
    justificatif: "FACULTATIF",
    types: ["MARIAGE_SALARIE", "MARIAGE_FAMILLE", "DECES_FAMILLE", "ENFANT_MALADE", "PROCHE_AIDANT", "ACCORD_HANDICAP"],
  },
  {
    cle: "FORMATION",
    nature: "ABSENCE",
    libelle: "Formation & Alternance",
    couleur: "#6647c1",
    justificatif: "FACULTATIF",
    types: ["CONTRAT_ECOLE", "FORMATION_PAYEE", "BILAN_COMPETENCES"],
  },
  {
    cle: "DIVERS",
    nature: "ABSENCE",
    libelle: "Arrêts, Engagements & Divers",
    couleur: "#fe6b8f",
    justificatif: "AUCUN",
    types: [
      "MALADIE",
      "ABSENCE_REMUNEREE",
      "ABSENCE_NON_REMUNEREE",
      "GARDE_NATIONALE_PAYEE",
      "GARDE_NATIONALE_NON_PAYEE",
      "FORMATION_POMPIER",
      "CONGE_SABBATIQUE",
    ],
  },
];

export const categorieDe = (t: TypeDemande) => CATEGORIES.find((c) => c.types.includes(t))!;
export const natureDe = (t: TypeDemande): Nature => categorieDe(t).nature;
/** Motif présélectionné en arrivant sur une nature. */
export const MOTIF_PAR_DEFAUT: Record<Nature, TypeDemande> = { PRESENCE: "TELETRAVAIL", ABSENCE: "CP" };

/* ---------- Planning d'équipe (confidentialité RGPD) ---------- */

/**
 * Motifs affichés tels quels aux collègues dans « Planning de mon équipe ». Tout autre motif (arrêt de travail,
 * accord handicap, enfant malade, proche aidant, mais aussi événements familiaux, garde nationale…) devient « Absent ».
 * Liste blanche : un motif ajouté plus tard reste masqué tant qu'il n'est pas déclaré non sensible ici.
 */
export const MOTIFS_VISIBLES_EQUIPE: readonly TypeDemande[] = [
  "CP",
  "RTT",
  "TELETRAVAIL",
  "CONTRAT_ECOLE",
  "FORMATION_PAYEE",
  "CET",
  "RECUPERATION",
  "REPOS_COMPENSATEUR",
  "RCE",
];

/** Motif tel qu'un collègue peut le voir : le motif réel, ou « ABSENT » sans indice sur sa nature. */
export type MotifEquipe = TypeDemande | "ABSENT";
export const motifPourEquipe = (t: TypeDemande): MotifEquipe => (MOTIFS_VISIBLES_EQUIPE.includes(t) ? t : "ABSENT");

/** Couleur neutre d'« Absent » : ni celle du motif ni celle de sa catégorie (elles trahiraient la nature). */
export const COULEUR_ABSENT = "#8b93b8";
export const libelleMotifEquipe = (m: MotifEquipe) => (m === "ABSENT" ? "Absent" : LIBELLES_TYPE[m]);
export const couleurMotifEquipe = (m: MotifEquipe) => (m === "ABSENT" ? COULEUR_ABSENT : couleurDemande(m));

/** Couleur d'une demande au planning : celle de son type, sinon celle de sa catégorie. */
export const couleurDemande = (t: TypeDemande): string =>
  (COULEURS_TYPE as Partial<Record<TypeDemande, string>>)[t] ?? categorieDe(t).couleur;

/** Motifs qui ne peuvent pas être soumis sans justificatif. */
export const JUSTIFICATIF_REQUIS: readonly TypeDemande[] = [
  "MALADIE",
  "MARIAGE_SALARIE",
  "MARIAGE_FAMILLE",
  "DECES_FAMILLE",
  "ENFANT_MALADE",
  "GARDE_NATIONALE_PAYEE",
  "GARDE_NATIONALE_NON_PAYEE",
  "FORMATION_POMPIER",
];

/** Justificatif requis (liste ci-dessus), sinon facultatif pour les événements familiaux et la formation. */
export const justificatifPour = (t: TypeDemande): Justificatif =>
  JUSTIFICATIF_REQUIS.includes(t) ? "OBLIGATOIRE" : categorieDe(t).justificatif;

/** Le préavis couvre toute une période : dans une case du planning, une demande posée pendant ce temps passe avant lui. */
export const preavisEnDernier = <T,>(liste: T[], typeDe: (x: T) => MotifEquipe): T[] =>
  [...liste].sort((a, b) => Number(typeDe(a) === "PREAVIS") - Number(typeDe(b) === "PREAVIS"));

/* ---------- Compteurs débités par une absence ---------- */

/** Compteurs contrôlés avant soumission : CP, RTT et CET en jours, récupération en heures. */
export const TYPES_DECOMPTES = ["CP", "RTT", "CET", "RECUP"] as const;
export type CompteurDebite = (typeof TYPES_DECOMPTES)[number];

/** Une journée de récupération débite 7 h du compteur (35 h / 5 jours), une demi-journée 3,5 h. */
export const HEURES_PAR_JOUR = 7;

/** Motifs qui débitent un compteur à la validation, avec l'unité de ce compteur. */
export const DEBITS: Partial<Record<TypeDemande, { compteur: CompteurDebite; unite: "j" | "h"; libelle: string }>> = {
  CP: { compteur: "CP", unite: "j", libelle: "de congés payés" },
  RTT: { compteur: "RTT", unite: "j", libelle: "de RTT / JDR" },
  CET: { compteur: "CET", unite: "j", libelle: "du CET" },
  RECUPERATION: { compteur: "RECUP", unite: "h", libelle: "de récupération" },
};

/** Volume débité pour `jours` jours ouvrés (en heures pour la récupération). */
export const volumeDebite = (t: TypeDemande, jours: number) => (DEBITS[t]?.unite === "h" ? jours * HEURES_PAR_JOUR : jours);

/* ---------- Justificatif ---------- */

/**
 * Taille maximale d'un justificatif : une Server Action accepte 1 Mo par défaut, formulaire compris.
 * Les photos plus lourdes sont recompressées dans le navigateur avant l'envoi.
 */
export const MAX_JUSTIFICATIF = 900 * 1024;
export const TYPES_JUSTIFICATIF = ["application/pdf", "image/jpeg", "image/png"] as const;
export type TypeJustificatif = (typeof TYPES_JUSTIFICATIF)[number];

/** Justificatif joint à une demande, sans son contenu (lu à la demande, voir `justificatifs.ts`). */
export type InfoJustificatif = { nom: string; type: TypeJustificatif; taille: number };

/** Contenu d'un justificatif renvoyé au navigateur pour l'aperçu. */
export type ContenuJustificatif = { ok: true; nom: string; type: TypeJustificatif; base64: string } | { ok: false; erreur: string };

export const LIBELLES_STATUT: Record<Statut, string> = {
  BROUILLON: "Brouillon",
  EN_ATTENTE: "En attente",
  VALIDEE: "Validée",
  REFUSEE: "Refusée",
  ANNULEE: "Annulée",
};

/** Demande d'annulation d'une demande validée (`public.gta_annulations`) ; horodatages ISO. */
export type Annulation = {
  statut: "EN_ATTENTE" | "ACCEPTEE" | "REFUSEE";
  motif: string | null;
  motifRefus: string | null;
  demandeeLe: string;
  decideeLe: string | null;
  /** Jours à retirer (« AAAA-MM-JJ ») ; null = toute la demande. */
  jours: string[] | null;
};
export const MAX_MOTIF_ANNULATION = 500;

/** Demande validée dont l'annulation attend la décision du manager ou des RH. */
export const annulationEnCours = (d: Pick<Demande, "statut" | "annulation">) => d.statut === "VALIDEE" && d.annulation?.statut === "EN_ATTENTE";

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
  justificatif: InfoJustificatif | null;
  /** Dernière demande d'annulation. */
  annulation: Annulation | null;
  /** Demandes d'annulation précédentes, déjà décidées, de la plus ancienne à la plus récente. */
  annulationsPassees: Annulation[];
};

/** Soldes réels (table centrale et compteur de récupération) et volumes encore en attente. */
export type Soldes = {
  cp: number;
  rtt: number;
  /** Compte épargne-temps (jours) : 0 sans ligne dans `gta_compteurs_cet`. */
  cet: number;
  recupHeures: number;
  tauxTempsTravail: number;
  /** cet : jours ; recup : heures de récupération posées en absence, à débiter à la validation. */
  enAttente: { cp: number; rtt: number; cet: number; recup: number; heuresSup: number };
};

/* ---------- Espaces Manager et Expert ---------- */

/**
 * Salariés affichés par un espace, par rapport au compte connecté (`idManager`) : ses subordonnés directs (`EQUIPE`, Espace
 * Manager), tous les autres, sans manager compris (`HORS_EQUIPE`, Espace Expert par défaut), ou tout le monde (`ENTREPRISE`).
 */
export type Perimetre = { mode: "EQUIPE" | "HORS_EQUIPE" | "ENTREPRISE"; idManager: number };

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
  /** Compteur RTT / JDR ouvert (false en temps plein 35h sans reliquat). */
  repos: boolean;
  /** Table centrale, en lecture seule : type de contrat (« CDI », « Freelance »…) et date de fin de contrat. */
  typeContrat: string;
  finContrat: string | null;
};

/** Demande d'un salarié sur le mois (planning : EN_ATTENTE et VALIDEE ; récapitulatif : VALIDEE). */
export type DemandeEquipe = Pick<
  Demande,
  "id" | "type" | "dateDebut" | "demiJourneeDebut" | "dateFin" | "demiJourneeFin" | "nbHeures" | "statut"
> & { idCollaborateur: number };

export const COMPTEURS = ["CP", "RTT", "RECUP"] as const;
export type Compteur = (typeof COMPTEURS)[number];
export const LIBELLES_COMPTEUR: Record<Compteur, string> = { CP: "Congés payés (j)", RTT: "RTT / JDR (j)", RECUP: "Récupération (h)" };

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

/** Réponse d'une action des espaces Manager et Expert. */
export type EtatAction = { ok: true; message: string; jeton: number } | { ok: false; erreur: string } | null;

/** Réponse de l'action « Nouvelle demande ». */
export type EtatSoumission = { ok: true; jeton: number } | { ok: false; erreurs: string[] } | null;

export const MAX_COMMENTAIRE = 1000;
export const MAX_HEURES = 60;

const NOMBRE = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
export const formaterNombre = (n: number) => NOMBRE.format(n);
