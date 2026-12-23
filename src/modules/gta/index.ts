/** Seule porte d'entrée du module : tout le reste est privé. */
export { default as AccueilGta, metadata as metadataAccueilGta } from "./pages/AccueilGta";
export { ChargementGta } from "./composants/Chargement";
/** Assistant (`src/workflows/assistant*.ts`) : fiches d'utilisation et droits du compte connecté. */
export { FICHES_GTA } from "./donnees/fichesUtilisation";
export { droitsFiches as droitsFichesGta } from "./donnees/droits";
