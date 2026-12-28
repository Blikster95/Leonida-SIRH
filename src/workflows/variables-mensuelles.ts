/**
 * Workflow « variables mensuelles » : la Vue globale affiche et exporte le récapitulatif mensuel des variables. Le calcul, ses tables
 * (`gta_*`) et le contrôle des droits restent dans la GTA : toute l'entreprise pour les RH, équipe directe pour un manager.
 */
export { lireRecapitulatifMensuel, type LigneRecapitulatif, type RecapitulatifMensuel } from "@/modules/gta";
