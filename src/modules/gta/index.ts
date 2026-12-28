/** Seule porte d'entrée du module : tout le reste est privé. */
export { default as AccueilGta, metadata as metadataAccueilGta } from "./pages/AccueilGta";
export { ChargementGta } from "./composants/Chargement";
/** Assistant (`src/workflows/assistant*.ts`) : fiches d'utilisation et droits du compte connecté. */
export { FICHES_GTA } from "./donnees/fichesUtilisation";
export { droitsFiches as droitsFichesGta } from "./donnees/droits";
/** Sortie d'un salarié (module Parcours, `src/workflows/sortie.ts`) : « Préavis en cours », dans la transaction de l'appelant. */
export { poserPreavis, retirerPreavis } from "./donnees/preavis";
/** Intégration d'un salarié (module Parcours, `src/workflows/integration.ts`) et fin d'essai d'un contrat (ADP, `jours-ouvres.ts`) : jours fériés, ponts et fermetures du planning. */
export { estOuvre, numeroJour, prochainJourOuvre, versFermetures, versIso, type Fermetures } from "./donnees/calendrier";
export { lireFermetures } from "./donnees/parametrage";
/** Récapitulatif mensuel et totaux du tableau de bord (Vue globale, `src/workflows/variables-mensuelles.ts` et `indicateurs-globaux.ts`) : calcul et droits restent ici. */
export { lireIndicateursAbsences, type IndicateursAbsences } from "./donnees/recapitulatif";
export { lireRecapitulatifMensuel, type LigneRecapitulatif, type RecapitulatifMensuel } from "./donnees/recapitulatif";
