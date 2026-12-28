/**
 * Workflow « rendez-vous du planning » : « Mon planning » (GTA) affiche les entretiens de période d'essai et la journée d'intégration, qui
 * restent dans le module Parcours. À charger par `import()` : Parcours dépend lui-même de la GTA (`integration.ts`), un import statique bouclerait.
 */
export { lireRendezVous, type RendezVous } from "@/modules/parcours";
