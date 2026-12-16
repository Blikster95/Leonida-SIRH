/**
 * Module Formation – seule porte d'entrée (règle de cloisonnement).
 * Lot 1 – Catalogue Formation ; fondations des Lots 2 (Besoins et suivi) et 3 (Référentiel de compétences).
 */
export { default as AccueilFormation, metadata as metadataAccueilFormation } from "./pages/AccueilFormation";
export { rechercherFormations } from "./donnees/recherche";
export type { ResultatFormation } from "./donnees/catalogue";
export type { StatutFormation, StatutProposition, StatutInscription } from "./donnees/types";
export { PALIERS, palier } from "./donnees/types";
