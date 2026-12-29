/**
 * Workflow « sortie en masse » : l'import et l'export en masse (ADP, affichés dans la Vue globale) enregistrent et lisent les sorties du
 * module Parcours, avec les mêmes effets que « Effectuer une fin de contrat ». À charger par `import()` dans la fonction qui s'en sert :
 * Parcours dépend lui-même de l'ADP (`sortie.ts`), un import statique bouclerait.
 */
export { certifierSalaries, enregistrerSortieDans, lireMotifsSortie, sortiesEnCours, sortiesMigrees } from "@/modules/parcours";
