/** Seule porte d'entrée du module : tout le reste est privé. */
/** Route /api/parametrage/journal-audit. */
export { exporterJournal } from "./donnees/journalSecurite";
export { default as AccueilParametrage, metadata as metadataAccueilParametrage } from "./pages/AccueilParametrage";
export { ChargementParametrage } from "./composants/Chargement";
/** Assistant (`src/workflows/assistant*.ts`) : fiches d'utilisation. */
export { FICHES_PARAMETRAGE } from "./donnees/fichesUtilisation";
