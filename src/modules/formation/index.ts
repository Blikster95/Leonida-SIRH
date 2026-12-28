/**
 * Module Formation – seule porte d'entrée (règle de cloisonnement).
 * Lot 1 – Catalogue Formation ; fondations des Lots 2 (Besoins et suivi) et 3 (Référentiel de compétences).
 */
export { default as AccueilFormation, metadata as metadataAccueilFormation } from "./pages/AccueilFormation";
export { ChargementFormation } from "./composants/Chargement";
export { rechercherFormations } from "./donnees/recherche";
export type { ResultatFormation } from "./donnees/catalogue";
export type { StatutFormation, StatutProposition, StatutInscription } from "./donnees/types";
export { PALIERS, palier } from "./donnees/types";
/** Recherche globale (Ctrl + K) : droits du compte connecté, pour `src/workflows/droits-recherche.ts`. */
export { droitsRecherche as droitsRechercheFormation } from "./donnees/droits";
/** Assistant (`src/workflows/assistant*.ts`) : fiches d'utilisation et droits du compte connecté. */
export { FICHES_FORMATION } from "./donnees/fichesUtilisation";
export { droitsFiches as droitsFichesFormation } from "./donnees/droits";
/** Tableau de bord de la Vue globale (`src/workflows/indicateurs-globaux.ts`) : budget, réalisation et heures, en totaux. */
export { lireIndicateursFormation, type IndicateursFormation } from "./donnees/indicateursGlobaux";
