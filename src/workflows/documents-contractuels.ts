/**
 * Workflow « documents contractuels » : l'Administration du personnel réunit les données d'un contrat ou d'un avenant ; le Paramétrage les
 * fusionne dans son modèle Word actif, avec la fiche « Entreprise », et rend le PDF. À charger par `import()` : l'index du Paramétrage
 * réunit toutes ses pages. Les droits sont vérifiés par l'appelant.
 */
export { ModeleInvalide, produireDocument } from "@/modules/parametrage";
