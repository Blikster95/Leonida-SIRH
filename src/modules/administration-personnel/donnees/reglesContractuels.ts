/** Contrats et avenants générés en PDF, et suivi de leur signature : règles partagées serveur / navigateur (migration 0065). */

export const TYPES_CONTRACTUELS = {
  contrat_cdi: { libelle: "Contrat de travail", detail: "CDI", fichier: "Contrat_de_travail_CDI", categorie: "CONTRAT_TRAVAIL" },
  contrat_cdd: { libelle: "Contrat de travail", detail: "CDD", fichier: "Contrat_de_travail_CDD", categorie: "CONTRAT_TRAVAIL" },
  avenant_temps_travail: { libelle: "Avenant changement de temps de travail", detail: "Avenant", fichier: "Avenant_temps_de_travail", categorie: "AVENANT_CONTRAT" },
} as const;
export type TypeContractuel = keyof typeof TYPES_CONTRACTUELS;

export const STATUTS_CONTRACTUELS = { EN_ATTENTE: "En attente", ENVOYE: "Envoyé pour signature", SIGNE: "Reçu / Signé" } as const;
export type StatutContractuel = keyof typeof STATUTS_CONTRACTUELS;

/** Document d'une période de contrat : généré (`id`) ou encore à générer. */
export type Contractuel = {
  id: number | null;
  type: TypeContractuel;
  periode: number | null;
  /** Début du contrat ou date d'effet de l'avenant. */
  effet: string | null;
  statut: StatutContractuel | null;
  genereLe: string | null;
  generePar: string | null;
  envoyeLe: string | null;
  signeLe: string | null;
  /** Copie archivée dans « Mes documents ». */
  archive: boolean;
  /** Période de contrat modifiée après la génération d'un document non signé. */
  aVerifier: boolean;
};

export type ResultatContractuel = { ok: true; message: string; id: number } | { ok: false; erreur: string };

export const LONGUEUR_MOTIF_CDD = 300;

/** Le PDF s'ouvre dans un onglet ; les droits sont revérifiés par la route. */
export const adressePdf = (id: number) => `/api/administration/documents-generes?id=${id}`;
/** Fiche d'intégration du salarié (module Parcours), où se suit la signature. */
export const lienSuiviSignature = (salarie: number) => `/parcours?onglet=integration&salarie=${salarie}`;
