/**
 * API publique des alertes pour les modules :
 *   import { creerAlerte } from "@/core/alertes";
 *   await creerAlerte({ destinataire: idCollaborateur, module: "GTA", niveau: "ROUGE",
 *                       intitule: "Badgeage manquant", lien: "/gta/badgeages/42" });
 */
export { acquitterPourTous, creerAlerte, type NouvelleAlerte } from "./creer";
export type { ModuleOrigine, Niveau } from "./types";
