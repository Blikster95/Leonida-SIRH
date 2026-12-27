/**
 * Workflow « sortie » : le module Parcours enregistre ou annule la fin de contrat d'un salarié. La date reste écrite par l'Administration
 * du personnel, et le « Préavis en cours » par la GTA. Une seule transaction, ouverte par le module Parcours, qui vérifie aussi les droits.
 */
export {
  RefusSortie,
  annulerFinContrat,
  enregistrerFinContrat,
  lireFinsContrat,
  listerSalariesSortants,
  type SalarieSortant,
} from "@/modules/administration-personnel";
export { poserPreavis, retirerPreavis } from "@/modules/gta";
