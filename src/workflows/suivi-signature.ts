/**
 * Workflow « suivi de signature » : le module Parcours propose de générer le contrat à la fin d'une embauche, et affiche dans « Intégration »
 * les contrats et avenants à faire signer. Données, tables et actions restent dans l'Administration du personnel, qui revérifie les droits.
 */
export { DocumentsContractuels, SignaturesEnCours, genererContratEmbauche } from "@/modules/administration-personnel";
