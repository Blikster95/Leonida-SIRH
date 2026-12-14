/** Seule porte d'entrée du module : tout le reste est privé. */
export { default as AccueilRecrutement, metadata as metadataAccueilRecrutement } from "./pages/AccueilRecrutement";

/*
 * Points de connexion pour les futurs workflows (`src/workflows/`) :
 *   - types partagés et liens internes (offre, cooptation, demande, candidature) ;
 *   - recherche du module selon les droits (L2-N05), à brancher sur une future recherche globale du SIRH ;
 *   - Lot 3 : contrat `MoteurCompatibilite` à implémenter pour l'analyse de compatibilité interne.
 */
export type { OffreProduction, CooptationProduction, CandidatureResume, StatutCooptation, StatutOffre, StatutCandidature } from "./donnees/types";
export type { StatutDemande, ResultatRecherche, AnalyseCompatibilite } from "./donnees/typesPilotage";
export type { MoteurCompatibilite, ProfilCompatible } from "./donnees/compatibilite";
export { lienProduction as lienRecrutementProduction, lienSalarie as lienRecrutementSalarie } from "./donnees/liens";
export { rechercherRecrutement } from "./donnees/recherche";
