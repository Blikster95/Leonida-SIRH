/** Seule porte d'entrée du module : tout le reste est privé. */
export { default as AccueilRecrutement, metadata as metadataAccueilRecrutement } from "./pages/AccueilRecrutement";

/*
 * Points de connexion pour le Lot 2 (Offres, Candidatures, Tableau de bord) et les futurs workflows,
 * utilisables via `src/workflows/` : types partagés et liens internes vers une offre ou ses cooptations.
 */
export type { OffreProduction, CooptationProduction, CandidatureResume, StatutCooptation, StatutOffre } from "./donnees/types";
export { lienProduction as lienRecrutementProduction, lienSalarie as lienRecrutementSalarie } from "./donnees/liens";
