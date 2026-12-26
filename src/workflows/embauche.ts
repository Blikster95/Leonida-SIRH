/**
 * Workflow « embauche » : le module Parcours prépare l'arrivée d'un salarié, dont la fiche, le contrat et la protection sociale restent
 * écrits par l'Administration du personnel. Une seule transaction, ouverte par le module Parcours, qui vérifie aussi les droits.
 */
export {
  RefusEmbauche,
  creerFicheSalarie,
  deplacerArrivee,
  lireListesEmbauche,
  proposerEmail,
  type Homonyme,
  type ListesEmbauche,
  type SaisieEmbauche,
} from "@/modules/administration-personnel";
