/**
 * Workflow « intégration » : le module Parcours suit l'arrivée d'un salarié. La période d'essai est lue et renouvelée dans le contrat, par
 * l'Administration du personnel ; les jours ouvrés viennent du calendrier de la GTA. La transaction et les droits restent au module Parcours.
 */
export { RefusEssai, lireEssais, renouvelerFinEssai, type Essai } from "@/modules/administration-personnel";
export { estOuvre, lireFermetures, numeroJour, versFermetures, versIso, type Fermetures } from "@/modules/gta";
