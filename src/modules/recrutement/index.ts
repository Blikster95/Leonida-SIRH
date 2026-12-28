/** Seule porte d'entrée du module : tout le reste est privé. */
export { default as AccueilRecrutement, metadata as metadataAccueilRecrutement } from "./pages/AccueilRecrutement";
export { ChargementRecrutement } from "./composants/Chargement";

/*
 * Points de connexion pour les futurs workflows (`src/workflows/`) :
 *   - types partagés et liens internes (offre, cooptation, demande, candidature) ;
 *   - recherche du module selon les droits (L2-N05), à brancher sur une future recherche globale du SIRH ;
 */
export type { OffreProduction, CooptationProduction, StatutCooptation, StatutOffre, StatutCandidature } from "./donnees/types";
export type { StatutDemande, ResultatRecherche } from "./donnees/typesPilotage";
export { lienProduction as lienRecrutementProduction, lienSalarie as lienRecrutementSalarie } from "./donnees/liens";
export { rechercherRecrutement } from "./donnees/recherche";
/** Recherche globale (Ctrl + K) : droits du compte connecté, pour `src/workflows/droits-recherche.ts`. */
export { droitsRecherche as droitsRechercheRecrutement } from "./donnees/droits";
/** Assistant (`src/workflows/assistant*.ts`) : fiches d'utilisation et droits du compte connecté. */
export { FICHES_RECRUTEMENT } from "./donnees/fichesUtilisation";
export { droitsFiches as droitsFichesRecrutement } from "./donnees/droits";
/** Tableau de bord de la Vue globale (`src/workflows/indicateurs-globaux.ts`) : postes, délai et sources, en totaux. */
export { lireIndicateursRecrutement, type IndicateursRecrutement } from "./donnees/indicateursGlobaux";
/** Embauche (module Parcours, `src/workflows/embauche.ts`) : candidats retenus et suivi de leur candidature, en lecture seule. */
export { lireCandidatsRetenus, lireCandidaturesRevenues, verrouillerCandidatRetenu, type CandidatRetenu, type CandidatureRevenue } from "./donnees/embauches";
