/** Import en masse des fiches salariés : colonnes de la matrice et types partagés serveur / navigateur. */

/**
 * Colonnes de la matrice, alignées sur la période de contrat en vigueur (public.adp_periodes_contrat),
 * recopiée ensuite dans la table centrale public.collaborateurs. L'ordre est celui du fichier Excel.
 */
export const COLONNES_IMPORT = [
  { cle: "matricule", libelle: "Matricule", format: "Obligatoire. Matricule du salarié (id_collaborateur), nombre entier. Clé de recherche, jamais modifiée." },
  { cle: "poste", libelle: "Poste", format: "Intitulé exact d'un poste actif du référentiel (Paramétrage > Postes) du service de la colonne service, ou du service actuel si elle est vide." },
  { cle: "service", libelle: "Service", format: "Code d'un service actif (Paramétrage > Services), ex. IT, RH, VENTES, ou son libellé (ex. « Informatique »)." },
  { cle: "type_contrat", libelle: "Type de contrat", format: "CDI, CDD, Alternance ou Stage. Un CDI ne peut pas avoir de date de fin de contrat." },
  { cle: "categorie", libelle: "Catégorie", format: "EMPLOYE, TAM ou CADRE (ou « Employé », « Cadre »)." },
  { cle: "statut_cadre", libelle: "Statut cadre", format: "CADRE ou NON_CADRE (ou « Non-cadre »)." },
  { cle: "cycle_travail", libelle: "Cycle de travail", format: "Code du cycle de la GTA : 35H, 39H ou FORFAIT_JOURS." },
  { cle: "etp", libelle: "ETP", format: "Taux de temps de travail entre 0,01 et 1 (ex. 0,8), ou en pourcentage (ex. 80 %)." },
  { cle: "salaire_brut", libelle: "Salaire brut", format: "Salaire brut mensuel en euros, nombre positif (ex. 2850 ou 2 850,50)." },
  { cle: "lieu_travail", libelle: "Lieu de travail", format: "Libellé d'un site actif (Paramétrage > Sites)." },
  { cle: "manager_email", libelle: "Manager", format: "E-mail professionnel (ou matricule) d'un salarié présent, différent du salarié lui-même." },
  { cle: "rh_referent_email", libelle: "RH référent", format: "E-mail professionnel (ou matricule) d'un salarié présent du service RH, différent du salarié lui-même." },
  { cle: "rrh_referent_email", libelle: "RRH référent", format: "E-mail professionnel (ou matricule) d'un salarié présent du service RH, différent du salarié lui-même." },
] as const;

export type CleImport = (typeof COLONNES_IMPORT)[number]["cle"];
export type CleModifiable = Exclude<CleImport, "matricule">;
export const CLES_IMPORT: readonly CleImport[] = COLONNES_IMPORT.map((c) => c.cle);

export const NOM_MATRICE = "matrice_import_masse_adp.xlsx";
/** Garde-fous : taille du fichier traité en une fois et longueur d'une cellule. */
export const LIGNES_MAX = 2000;
export const CELLULE_MAX = 500;

/** Règle d'or : vide, null, undefined ou uniquement des espaces = « pas de changement ». */
export const estVide = (v: unknown) => v === null || v === undefined || String(v).trim() === "";

/** Ligne lue dans le fichier : numéro de ligne Excel et cellules brutes (texte) par clé de colonne. */
export type LigneFichier = { numero: number; cellules: Partial<Record<CleImport, string>> };

export type CelluleAnalysee = { valeur: string; erreur?: string; modifiee?: boolean };
export type Changement = { cle: CleModifiable; libelle: string; avant: string; apres: string };
export type EtatLigne = "MODIFIEE" | "IDENTIQUE" | "ERREUR";

export type LigneAnalysee = {
  numero: number;
  salarie: string | null;
  etat: EtatLigne;
  cellules: Partial<Record<CleImport, CelluleAnalysee>>;
  changements: Changement[];
};

export type Analyse = {
  ok: true;
  lignes: LigneAnalysee[];
  /** Nombre de cellules en erreur (cases rouges). */
  erreurs: number;
  modifiees: number;
  identiques: number;
};

export type ResultatAnalyse = Analyse | { ok: false; erreur: string };
/** Cellule rejetée à l'enregistrement : ligne Excel, matricule, colonne et motif exact. */
export type Rejet = { numero: number; matricule: string; colonne: string; motif: string };

/** Import partiel : les lignes vertes sont écrites, les grises ignorées, les lignes en erreur rejetées. */
export type ResultatEnregistrement =
  | { ok: true; misAJour: number; inchanges: number; lignesRejetees: number[]; rejets: Rejet[] }
  | { ok: false; erreur: string; analyse?: Analyse };
