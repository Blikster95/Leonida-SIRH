/**
 * Workflow « jours ouvrés » : l'Administration du personnel reporte une fin de période d'essai au jour ouvré suivant, d'après le calendrier
 * de la GTA (week-ends, jours fériés, ponts et fermetures). À charger par `import()` : l'index de la GTA réunit toutes ses pages.
 */
export { lireFermetures, prochainJourOuvre, versFermetures } from "@/modules/gta";
