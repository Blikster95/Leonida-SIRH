/**
 * Workflow « briques transverses de l'ADP » : les modules Communication et Vue globale affichent des sections dont les
 * données, tables (`adp_tickets`, `adp_documents`, fiches salariés) et Server Actions restent dans le module
 * Administration du personnel. Chaque section revérifie elle-même l'identité et le rôle côté serveur.
 */
export {
  ExportMasseSection,
  ImportMasseSection,
  SuiviDocuments,
  SuiviTickets,
  TicketSuivi,
  generateMetadataTicket,
} from "@/modules/administration-personnel";
