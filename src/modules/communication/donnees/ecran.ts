import type { EcranCommunication } from "./fichesUtilisation";

export type ParamsCommunication = Record<string, string | undefined>;

/** Écrans affichés selon l'adresse, avec les mêmes paramètres que les sections de l'ADP (`SuiviTickets`, `SuiviDocuments`). */
export const ecranTickets = (p: ParamsCommunication): EcranCommunication => (p.onglet === "clotures" ? "tickets-clotures" : "tickets");

export const ecranDocuments = (p: ParamsCommunication): EcranCommunication =>
  p.demandes === "attente" ? "documents-attente" : p.demandes === "terminees" ? "documents-terminees" : p.onglet === "termine" ? "documents-traites" : "documents";
