/** Seule porte d'entrée du module : tout le reste est privé. */
export { default as AnnuaireLayout, metadata as metadataAnnuaire } from "./pages/AnnuaireLayout";
export { default as DossierPage, generateMetadata as generateMetadataDossier } from "./pages/DossierPage";
export { default as DossierIntrouvable } from "./pages/DossierIntrouvable";
export { default as MonDossierPage, metadata as metadataMonDossier } from "./pages/MonDossierPage";
export { VersAnnuaire, VersDossier, VersMonDossier } from "./pages/Redirections";
export { Panneau as DossierLayout } from "./composants/Panneau";
export { default as ContratsRecherchePage, metadata as metadataContrats } from "./pages/ContratsRecherchePage";
export { default as ContratPage, generateMetadata as generateMetadataContrat } from "./pages/ContratPage";
export { default as DossiersPersonnelsRecherchePage, metadata as metadataDossiersPersonnels } from "./pages/DossiersPersonnelsRecherchePage";
export { default as DossierPersonnelPage, generateMetadata as generateMetadataDossierPersonnel } from "./pages/DossierPersonnelPage";
export { default as EvenementsRecherchePage, metadata as metadataEvenements } from "./pages/EvenementsRecherchePage";
export { default as EvenementsPage, generateMetadata as generateMetadataEvenements } from "./pages/EvenementsPage";
export { default as ProtectionSocialeRecherchePage, metadata as metadataProtectionSociale } from "./pages/ProtectionSocialeRecherchePage";
export { default as ProtectionSocialePage, generateMetadata as generateMetadataProtectionSociale } from "./pages/ProtectionSocialePage";
export { default as DocumentsSalariesPage, metadata as metadataDocumentsSalaries } from "./pages/DocumentsSalariesPage";
export { default as TicketsPage, metadata as metadataTickets } from "./pages/TicketsPage";
export { default as TicketPage, generateMetadata as generateMetadataTicket } from "./pages/TicketPage";
export { default as ImportExportPage, metadata as metadataImportExport } from "./pages/ImportExportPage";
