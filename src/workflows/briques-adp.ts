/**
 * Workflow « briques transverses de l'ADP » : les modules Communication et Vue globale affichent des sections dont les
 * données, tables (`adp_tickets`, `adp_documents`, fiches salariés) et Server Actions restent dans le module
 * Administration du personnel. Chaque section revérifie elle-même l'identité et le rôle côté serveur.
 */
export {
  BoutonClasseur,
  ExportMasseSection,
  ImportMasseSection,
  NouvelleDemande,
  SuiviDocuments,
  SuiviTickets,
  TicketSuivi,
  generateMetadataTicket,
  type ClasseurPret,
} from "@/modules/administration-personnel";
