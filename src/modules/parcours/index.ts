/** Seule porte d'entrée du module Parcours : embauche, sortie et intégration des salariés (service RH et RH_ADMIN). */
export { default as ParcoursPage, metadata as metadataParcours } from "./pages/Parcours";
export { FICHES_PARCOURS } from "./donnees/fichesUtilisation";
/** Import et export en masse (ADP, `src/workflows/sortie-masse.ts`) : sorties écrites et lues comme ici. L'appelant vérifie les droits. */
export { enregistrerSortieDans, lireMotifsSortie } from "./donnees/enregistrement";
export { sortiesEnCours, sortiesMigrees } from "./donnees/sorties";
