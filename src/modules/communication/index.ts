/** Seule porte d'entrée du module Communication (service RH et RH_ADMIN) : suivi des tickets et des documents salariés. */
export {
  AccueilCommunication,
  ChargementCommunication,
  SuiviDocumentsPage,
  SuiviTicketsPage,
  TicketPage,
  generateMetadataTicket,
  metadataDocuments,
  metadataTickets,
} from "./pages/Communication";
/** Assistant (`src/workflows/assistant*.ts`) : fiches d'utilisation et adresses de leurs écrans. */
export { ADRESSES as ADRESSES_COMMUNICATION, FICHES_COMMUNICATION } from "./donnees/fichesUtilisation";
