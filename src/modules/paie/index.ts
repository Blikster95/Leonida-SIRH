/** Seule porte d'entrée du module Paie : tout le reste est privé. */
export { default as AccueilPaie, metadata as metadataAccueilPaie } from "./pages/AccueilPaie";
export { ChargementBulletin, ChargementPaie } from "./composants/Chargement";
export { default as FicheBulletin, metadata as metadataFicheBulletin } from "./pages/FicheBulletin";
export { telechargerBulletin } from "./donnees/telechargement";
export { exporterMasseSalariale } from "./donnees/exportMasse";
export { telechargerDsn } from "./donnees/telechargementDsn";
/** Assistant (`src/workflows/assistant*.ts`) : fiches d'utilisation. */
export { FICHES_PAIE } from "./donnees/fichesUtilisation";
