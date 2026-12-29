/** Seule porte d'entrée du module : tout le reste est privé. */
/** Route /api/parametrage/journal-audit. */
export { exporterJournal } from "./donnees/journalSecurite";
export { default as AccueilParametrage, metadata as metadataAccueilParametrage } from "./pages/AccueilParametrage";
export { ChargementParametrage } from "./composants/Chargement";
/** Route /api/parametrage/modeles : modèles Word des contrats et avenants. */
export { importerModele, telechargerModele } from "./donnees/modeles/routeModeles";
/** Documents contractuels (`src/workflows/documents-contractuels.ts`) : fusion dans le modèle actif et mise en page PDF. */
export { produireDocument, type DocumentProduit } from "./donnees/modeles/generation";
export { ModeleInvalide } from "./donnees/modeles/word";
export type { TypeModele, ValeursDocument } from "./donnees/modeles/variables";
/** Assistant (`src/workflows/assistant*.ts`) : fiches d'utilisation. */
export { FICHES_PARAMETRAGE } from "./donnees/fichesUtilisation";
