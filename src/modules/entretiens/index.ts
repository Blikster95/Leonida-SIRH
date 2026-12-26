/** Seule porte d'entrée du module : tout le reste est privé. */
export { default as AccueilEntretiens, metadata as metadataAccueilEntretiens } from "./pages/AccueilEntretiens";
export { ChargementDossierEntretien, ChargementEntretiens } from "./composants/Chargement";
export { default as DossierEntretien, metadata as metadataDossierEntretien } from "./pages/DossierEntretien";
/** Assistant (`src/workflows/assistant*.ts`) : fiches d'utilisation et droits du compte connecté. */
export { FICHES_ENTRETIENS } from "./donnees/fichesUtilisation";
export { droitsFiches as droitsFichesEntretiens } from "./donnees/droits";
