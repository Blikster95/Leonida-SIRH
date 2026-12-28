/** Import en masse des fiches salariés : types et outils partagés serveur / navigateur. Colonnes : `configImportMasse.ts`. */
import { CHAMPS_IMPORT, type ChampModifiable } from "./configImportMasse";
import { normaliser } from "./formats";
import { estDate } from "./reglesContrat";

/** Identifiant (`id`) d'un champ de `CHAMPS_IMPORT`. */
export type CleImport = string;
export const CLE_MATRICULE = "matricule";
export const champsModifiables = CHAMPS_IMPORT.filter((c): c is ChampModifiable => !c.required);

export const NOM_MATRICE = "matrice_import_masse_adp.xlsx";
/** Garde-fous : taille du fichier traité en une fois et longueur d'une cellule. */
export const LIGNES_MAX = 2000;
export const CELLULE_MAX = 500;

/** Règle d'or : vide, null, undefined ou uniquement des espaces = « pas de changement ». */
export const estVide = (v: unknown) => v === null || v === undefined || String(v).trim() === "";

/** Colonnes de la matrice pour des cases cochées : clés obligatoires, champs cochés et champs qui les accompagnent. */
export const colonnesMatrice = (coches: ReadonlySet<CleImport>) => CHAMPS_IMPORT.filter((c) => c.required || coches.has(c.avec ?? c.id));

/** Clé obligatoire de l'export : le matricule et ces champs, sans case propre. À l'import, seul le matricule est obligatoire. */
export const IDENTITE_EXPORT = { label: "Identité", description: "Toujours incluse : colonnes Matricule, Nom et Prénom.", champs: ["nom", "prenom"] as readonly CleImport[] };
/** Colonnes de l'export pour des cases cochées. */
export const colonnesDeLExport = (coches: ReadonlySet<CleImport>) => colonnesMatrice(new Set([...coches, ...IDENTITE_EXPORT.champs]));

const enCle = (s: string) => normaliser(s).trim().replace(/[\s\-’']+/g, "_");
/** En-tête du fichier → champ : `columnKey`, `label` ou `id`, sans casse, accents ni espaces. */
export const reconnaitreColonne = (entete: string): CleImport | null =>
  CHAMPS_IMPORT.find((c) => [c.columnKey, c.label, c.id].some((x) => enCle(x) === enCle(entete)))?.id ?? null;

/** Date d'une cellule : numéro de série Excel, JJ/MM/AAAA (ou - et .) ou AAAA-MM-JJ → AAAA-MM-JJ ; null si invalide. */
export function lireDate(texte: string): string | null {
  const t = texte.trim();
  let iso = t.slice(0, 10);
  const fr = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  if (/^\d{4,5}(\.\d+)?$/.test(t)) iso = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(t)) * 86_400_000).toISOString().slice(0, 10);
  else if (fr) iso = `${fr[3]}-${fr[2].padStart(2, "0")}-${fr[1].padStart(2, "0")}`;
  else if (!/^\d{4}-\d{2}-\d{2}([T ].*)?$/.test(t)) return null;
  // « 31/02 » : JavaScript reporte sur mars, d'où la comparaison avec la date relue.
  if (!estDate(iso) || new Date(`${iso}T00:00:00Z`).toISOString().slice(0, 10) !== iso) return null;
  return iso >= "1940-01-01" && iso <= "2100-12-31" ? iso : null;
}

/** Ligne lue dans le fichier : numéro de ligne Excel et cellules brutes (texte) par champ. */
export type LigneFichier = { numero: number; cellules: Partial<Record<CleImport, string>> };

export type CelluleAnalysee = { valeur: string; erreur?: string; modifiee?: boolean };
export type Changement = { cle: CleImport; libelle: string; avant: string; apres: string };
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
