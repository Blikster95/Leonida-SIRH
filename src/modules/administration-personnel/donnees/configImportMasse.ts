/**
 * CONFIGURATION DES COLONNES DE L'IMPORT ET DE L'EXPORT EN MASSE (Vue globale > Import en masse, Export de données).
 *
 * Pour proposer une nouvelle colonne, ajoutez UNE entrée à `CHAMPS_IMPORT` : la case à cocher, la matrice Excel, sa notice,
 * le contrôle du fichier, l'enregistrement et l'export en découlent, sans autre code à écrire. Exemple :
 *
 *   {
 *     id: "ville_naissance",
 *     label: "Ville de naissance",
 *     category: "IDENTITE",
 *     columnKey: "ville_naissance",
 *     description: "80 caractères au plus.",
 *     defaultSelected: false,
 *     destination: { table: "dossier", colonne: "ville_naissance" },
 *     controle: { type: "dossier", champ: "ville_naissance" },
 *   },
 *
 * L'ordre du tableau est celui des cases et des colonnes du fichier. La colonne SQL doit déjà exister (sinon : migration).
 * Donnée sensible (NIR, IBAN…) : ajoutez `sensible: true`, elle est alors chiffrée en base et jamais renvoyée au navigateur.
 */
import { CATEGORIES, STATUTS, TYPES_CONTRAT } from "./reglesContrat";
import type { ValeursDossier } from "./reglesDossier";

/** Thèmes des cases à cocher, dans l'ordre d'affichage. Un thème sans champ n'est pas affiché. */
export const CATEGORIES_IMPORT = {
  CLE: "Clé obligatoire",
  IDENTITE: "Identité & Coordonnées",
  CONTRAT: "Contrat & Affectation",
  BANQUE: "Données bancaires / Admin",
  TEMPS_SALAIRE: "Classification, temps de travail & salaire",
  RATTACHEMENTS: "Rattachements",
  SORTIE: "Sortie",
} as const;
export type CategorieImport = keyof typeof CATEGORIES_IMPORT;

/** Où la valeur est lue et écrite. */
export type Destination = {
  /**
   * `salarie` : fiche centrale (collaborateurs) ; `dossier` : dossier personnel (adp_dossiers_personnels) ;
   * `periode` : période de contrat en vigueur (adp_periodes_contrat), recopiée ensuite dans la fiche centrale.
   */
  table: "salarie" | "dossier" | "periode";
  colonne: string;
  /** Colonne de la fiche centrale tenue à l'identique, si la recopie de la période en vigueur ne la couvre pas. */
  copie?: string;
};

/** Contrôle (et conversion) appliqué à chaque cellule renseignée. */
export type Controle =
  /** Règles de l'écran Dossier personnel pour ce champ (`reglesDossier.ts`) : format, longueur, casse. */
  | { type: "dossier"; champ: keyof ValeursDossier }
  | { type: "texte"; max: number }
  /** Code enregistré → libellés acceptés (le premier est affiché), sans casse, accents ni espaces. */
  | { type: "liste"; choix: Readonly<Record<string, readonly string[]>> }
  | { type: "nombre"; min: number; max: number; decimales: number; pourcentage?: boolean }
  /** Montant en euros, positif ou nul. */
  | { type: "montant" }
  /** Date Excel, JJ/MM/AAAA ou AAAA-MM-JJ. */
  | { type: "date" }
  /** Valeur active d'un référentiel (Paramétrage, cycles de la GTA). */
  | { type: "referentiel"; source: "services" | "postes" | "sites" | "cycles" }
  /** E-mail professionnel ou matricule d'un salarié présent (`serviceRh` : du service RH uniquement). */
  | { type: "personne"; serviceRh?: boolean };

type Base = {
  /** Identifiant interne, unique. */
  id: string;
  /** Libellé de la case à cocher et des écrans de contrôle. */
  label: string;
  category: CategorieImport;
  /** En-tête de la colonne dans le fichier, unique. */
  columnKey: string;
  /** Format attendu : affiché sous la case et dans la feuille « Notice ». */
  description: string;
  /** Case cochée à l'ouverture de la page. */
  defaultSelected: boolean;
  /** Pas de case propre : la colonne accompagne celle de ce champ (ex. code postal avec l'adresse). */
  avec?: string;
};
/** Clé de recherche du salarié : toujours cochée, jamais modifiée. */
type ChampCle = Base & { required: true };
export type ChampModifiable = Base & {
  required?: false;
  sensible?: boolean;
  destination: Destination;
  controle: Controle;
  /** Écrit par le module Parcours et non dans `destination`, qui ne sert alors qu'à la lecture (`src/workflows/sortie-masse.ts`). */
  sortie?: true;
  /** Colonnes de l'export, si elles diffèrent de celle de l'import. */
  export?: readonly { label: string; format: "date" | "texte" }[];
};
export type ChampImport = ChampCle | ChampModifiable;

const liste = (choix: Record<string, string>) => Object.fromEntries(Object.entries(choix).map(([code, libelle]) => [code, [libelle]]));

export const CHAMPS_IMPORT: readonly ChampImport[] = [
  {
    id: "matricule",
    label: "Matricule",
    category: "CLE",
    columnKey: "matricule",
    description: "Obligatoire, nombre entier. Sert à retrouver le salarié, jamais modifié.",
    required: true,
    defaultSelected: true,
  },

  // Identité & Coordonnées
  {
    id: "nom",
    label: "Nom",
    category: "IDENTITE",
    columnKey: "nom",
    description: "80 caractères au plus, enregistré en majuscules.",
    defaultSelected: true,
    destination: { table: "salarie", colonne: "nom" },
    controle: { type: "dossier", champ: "nom" },
  },
  {
    id: "prenom",
    label: "Prénom",
    category: "IDENTITE",
    columnKey: "prenom",
    description: "80 caractères au plus.",
    defaultSelected: true,
    destination: { table: "salarie", colonne: "prenom" },
    controle: { type: "dossier", champ: "prenom" },
  },
  {
    id: "email_perso",
    label: "Email personnel",
    category: "IDENTITE",
    columnKey: "email_perso",
    description: "Ex. prenom.nom@exemple.fr. L'e-mail professionnel (connexion) n'est pas modifié.",
    defaultSelected: true,
    destination: { table: "dossier", colonne: "email_perso" },
    controle: { type: "dossier", champ: "email_perso" },
  },
  {
    id: "telephone_perso",
    label: "Téléphone",
    category: "IDENTITE",
    columnKey: "telephone",
    description: "Téléphone personnel, ex. 06 12 34 56 78 ou +33 6 12 34 56 78.",
    defaultSelected: true,
    destination: { table: "dossier", colonne: "telephone_perso" },
    controle: { type: "dossier", champ: "telephone_perso" },
  },
  {
    id: "adresse_1",
    label: "Adresse postale",
    category: "IDENTITE",
    columnKey: "adresse",
    description: "Numéro et voie, 120 caractères au plus.",
    defaultSelected: true,
    destination: { table: "dossier", colonne: "adresse_1" },
    controle: { type: "dossier", champ: "adresse_1" },
  },
  {
    id: "adresse_2",
    label: "Complément d'adresse",
    category: "IDENTITE",
    columnKey: "adresse_complement",
    description: "Bâtiment, étage… 120 caractères au plus.",
    defaultSelected: true,
    avec: "adresse_1",
    destination: { table: "dossier", colonne: "adresse_2" },
    controle: { type: "dossier", champ: "adresse_2" },
  },
  {
    id: "code_postal",
    label: "Code postal",
    category: "IDENTITE",
    columnKey: "code_postal",
    description: "3 à 10 caractères, zéro initial compris (ex. 01000).",
    defaultSelected: true,
    avec: "adresse_1",
    destination: { table: "dossier", colonne: "code_postal" },
    controle: { type: "dossier", champ: "code_postal" },
  },
  {
    id: "ville",
    label: "Ville",
    category: "IDENTITE",
    columnKey: "ville",
    description: "80 caractères au plus.",
    defaultSelected: true,
    avec: "adresse_1",
    destination: { table: "dossier", colonne: "ville" },
    controle: { type: "dossier", champ: "ville" },
  },

  // Contrat & Affectation
  {
    id: "date_embauche",
    label: "Date d'embauche",
    category: "CONTRAT",
    columnKey: "date_embauche",
    description: "JJ/MM/AAAA. Le début du premier contrat suit s'il commençait à l'ancienne date d'embauche.",
    defaultSelected: true,
    destination: { table: "salarie", colonne: "date_embauche" },
    controle: { type: "date" },
  },
  {
    id: "type_contrat",
    label: "Type de contrat",
    category: "CONTRAT",
    columnKey: "type_contrat",
    description: "CDI, CDD, Alternance ou Stage. Un CDI ne peut pas avoir de date de fin.",
    defaultSelected: true,
    destination: { table: "periode", colonne: "type_contrat" },
    controle: { type: "liste", choix: Object.fromEntries(TYPES_CONTRAT.map((t) => [t, [t]])) },
  },
  {
    id: "poste",
    label: "Poste / Intitulé",
    category: "CONTRAT",
    columnKey: "poste",
    description: "Intitulé d'un poste actif (Paramétrage > Postes) du service de la colonne service, ou du service actuel si elle est vide.",
    defaultSelected: true,
    destination: { table: "periode", colonne: "intitule_poste" },
    controle: { type: "referentiel", source: "postes" },
  },
  {
    id: "service",
    label: "Service / Département",
    category: "CONTRAT",
    columnKey: "service",
    description: "Code (ex. IT, RH) ou libellé d'un service actif (Paramétrage > Services).",
    defaultSelected: true,
    destination: { table: "periode", colonne: "code_service" },
    controle: { type: "referentiel", source: "services" },
  },
  {
    id: "date_fin",
    label: "Date de fin",
    category: "CONTRAT",
    columnKey: "date_fin",
    description: "JJ/MM/AAAA. Fin du contrat en vigueur (CDD, alternance, stage).",
    defaultSelected: true,
    destination: { table: "periode", colonne: "date_fin", copie: "date_fin_contrat" },
    controle: { type: "date" },
  },

  // Données bancaires / Admin
  {
    id: "iban",
    label: "IBAN",
    category: "BANQUE",
    columnKey: "iban",
    description: "Ex. FR76… Espaces acceptés, clé de contrôle vérifiée. Le mode de rémunération doit être RIB, ou vide (il passe alors à RIB).",
    defaultSelected: false,
    sensible: true,
    destination: { table: "dossier", colonne: "iban" },
    controle: { type: "dossier", champ: "iban" },
  },
  {
    id: "numero_secu",
    label: "NIR (n° de sécurité sociale)",
    category: "BANQUE",
    columnKey: "nir",
    description: "15 chiffres, clé comprise. Espaces acceptés.",
    defaultSelected: false,
    sensible: true,
    destination: { table: "dossier", colonne: "numero_secu" },
    controle: { type: "dossier", champ: "numero_secu" },
  },

  // Colonnes de la matrice d'origine, conservées
  {
    id: "categorie",
    label: "Catégorie",
    category: "TEMPS_SALAIRE",
    columnKey: "categorie",
    description: "EMPLOYE, TAM ou CADRE.",
    defaultSelected: false,
    destination: { table: "periode", colonne: "categorie" },
    controle: { type: "liste", choix: { ...liste(CATEGORIES), TAM: [CATEGORIES.TAM, "Technicien agent de maîtrise"] } },
  },
  {
    id: "statut_cadre",
    label: "Statut cadre",
    category: "TEMPS_SALAIRE",
    columnKey: "statut_cadre",
    description: "CADRE ou NON_CADRE.",
    defaultSelected: false,
    destination: { table: "periode", colonne: "statut_cadre" },
    controle: { type: "liste", choix: liste(STATUTS) },
  },
  {
    id: "cycle_travail",
    label: "Cycle de travail",
    category: "TEMPS_SALAIRE",
    columnKey: "cycle_travail",
    description: "Code d'un cycle actif de la GTA, ex. 35H, 39H ou FORFAIT_JOURS.",
    defaultSelected: false,
    destination: { table: "periode", colonne: "cycle_travail" },
    controle: { type: "referentiel", source: "cycles" },
  },
  {
    id: "etp",
    label: "ETP",
    category: "TEMPS_SALAIRE",
    columnKey: "etp",
    description: "Entre 0,01 et 1 (ex. 0,8), ou en pourcentage (ex. 80 %).",
    defaultSelected: false,
    destination: { table: "periode", colonne: "etp", copie: "taux_temps_travail" },
    controle: { type: "nombre", min: 0.01, max: 1, decimales: 2, pourcentage: true },
  },
  {
    id: "salaire_brut",
    label: "Salaire brut",
    category: "TEMPS_SALAIRE",
    columnKey: "salaire_brut",
    description: "Brut mensuel en euros, ex. 2850 ou 2 850,50.",
    defaultSelected: false,
    destination: { table: "periode", colonne: "salaire_brut", copie: "salaire_brut_mensuel" },
    controle: { type: "montant" },
  },
  {
    id: "lieu_travail",
    label: "Lieu de travail",
    category: "RATTACHEMENTS",
    columnKey: "lieu_travail",
    description: "Libellé d'un site actif (Paramétrage > Sites).",
    defaultSelected: false,
    destination: { table: "periode", colonne: "lieu_travail" },
    controle: { type: "referentiel", source: "sites" },
  },
  {
    id: "manager",
    label: "Manager",
    category: "RATTACHEMENTS",
    columnKey: "manager_email",
    description: "E-mail professionnel (ou matricule) d'un salarié présent.",
    defaultSelected: false,
    destination: { table: "periode", colonne: "manager_id" },
    controle: { type: "personne" },
  },
  {
    id: "rh_referent",
    label: "RH référent",
    category: "RATTACHEMENTS",
    columnKey: "rh_referent_email",
    description: "E-mail professionnel (ou matricule) d'un salarié présent du service RH.",
    defaultSelected: false,
    destination: { table: "periode", colonne: "rh_referent_id" },
    controle: { type: "personne", serviceRh: true },
  },
  {
    id: "rrh_referent",
    label: "RRH référent",
    category: "RATTACHEMENTS",
    columnKey: "rrh_referent_email",
    description: "E-mail professionnel (ou matricule) d'un salarié présent du service RH.",
    defaultSelected: false,
    destination: { table: "periode", colonne: "rrh_referent_id" },
    controle: { type: "personne", serviceRh: true },
  },

  // Sortie : mêmes effets que « Parcours > Sortie », motif Licenciement à l'import
  {
    id: "sortie",
    label: "Sortie",
    category: "SORTIE",
    columnKey: "Sortie",
    description: "Date de sortie en JJ/MM/AAAA",
    defaultSelected: false,
    destination: { table: "salarie", colonne: "date_fin_contrat" },
    controle: { type: "date" },
    sortie: true,
    export: [
      { label: "Date de sortie", format: "date" },
      { label: "Motif de sortie", format: "texte" },
    ],
  },
];

// Erreur de saisie dans la configuration : signalée dès le premier affichage de la page, plutôt qu'à l'import.
for (const propriete of ["id", "columnKey", "label"] as const) {
  const valeurs = CHAMPS_IMPORT.map((c) => c[propriete].toLowerCase());
  const double = valeurs.find((v, i) => valeurs.indexOf(v) !== i);
  if (double) throw new Error(`configImportMasse.ts : ${propriete} « ${double} » présent deux fois.`);
}
for (const c of CHAMPS_IMPORT) {
  if (c.avec && !CHAMPS_IMPORT.some((x) => x.id === c.avec && !x.avec)) {
    throw new Error(`configImportMasse.ts : « ${c.id} » accompagne « ${c.avec} », qui n'existe pas ou n'a pas de case.`);
  }
}
