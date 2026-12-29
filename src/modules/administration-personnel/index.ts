/** Seule porte d'entrée du module : tout le reste est privé. */
export { default as AnnuaireLayout, metadata as metadataAnnuaire } from "./pages/AnnuaireLayout";
export { default as DossierPage, generateMetadata as generateMetadataDossier } from "./pages/DossierPage";
export { default as DossierIntrouvable } from "./pages/DossierIntrouvable";
export { default as MonDossierPage, metadata as metadataMonDossier } from "./pages/MonDossierPage";
export { AccueilAdministration, VersDossier, VersMonDossier } from "./pages/Redirections";
export { Panneau as DossierLayout } from "./composants/Panneau";
export { ChargementDossier } from "./composants/ChargementDossier";
export { ChargementAdp, ChargementMonDossier } from "./composants/ChargementAdp";
export { default as ContratsRecherchePage, metadata as metadataContrats } from "./pages/ContratsRecherchePage";
export { default as ContratPage, generateMetadata as generateMetadataContrat } from "./pages/ContratPage";
export { default as DossiersPersonnelsRecherchePage, metadata as metadataDossiersPersonnels } from "./pages/DossiersPersonnelsRecherchePage";
export { default as DossierPersonnelPage, generateMetadata as generateMetadataDossierPersonnel } from "./pages/DossierPersonnelPage";
export { default as EvenementsRecherchePage, metadata as metadataEvenements } from "./pages/EvenementsRecherchePage";
export { default as EvenementsPage, generateMetadata as generateMetadataEvenements } from "./pages/EvenementsPage";
export { default as ProtectionSocialeRecherchePage, metadata as metadataProtectionSociale } from "./pages/ProtectionSocialeRecherchePage";
export { default as ProtectionSocialePage, generateMetadata as generateMetadataProtectionSociale } from "./pages/ProtectionSocialePage";
// Route /api/administration/donnees-sensibles.
export { revelerDonneeSensible } from "./donnees/revelation";
// Mes échanges > Mes tickets (pages servies sous /mes-echanges/tickets).
export { default as MesTicketsPage, metadata as metadataMesTickets } from "./pages/TicketsPage";
export { default as MonTicketPage, generateMetadata as generateMetadataTicket } from "./pages/TicketPage";
// Briques transverses : sections affichées par Communication et Vue globale (via src/workflows/).
export { NouvelleDemande, SuiviTickets } from "./pages/TicketsPage";
export { TicketSuivi } from "./pages/TicketPage";
export { SuiviDocuments } from "./pages/DocumentsSalariesPage";
export { ExportMasseSection, ImportMasseSection } from "./pages/ImportExportPage";
/** Export Excel mis en forme d'une autre brique (tableau de bord de la Vue globale). */
export { BoutonClasseur, type ClasseurPret } from "./composants/BoutonClasseur";
// Anciennes adresses (notifications déjà envoyées, favoris) : redirections.
export { VersTickets } from "./pages/TicketsPage";
export { VersTicket } from "./pages/TicketPage";
export { VersDocumentsSalaries } from "./pages/DocumentsSalariesPage";
export { VersImportExport } from "./pages/ImportExportPage";
/** Assistant (`src/workflows/assistant*.ts`) : fiches d'utilisation. */
export { FICHES_ADP } from "./donnees/fichesUtilisation";
/** Embauche (module Parcours, `src/workflows/embauche.ts`) : fiche, premier contrat et protection sociale, dans la transaction de l'appelant. */
export {
  RefusEmbauche,
  creerFicheSalarie,
  deplacerArrivee,
  lireListesEmbauche,
  proposerEmail,
  type Homonyme,
  type ListesEmbauche,
  type SaisieEmbauche,
} from "./donnees/embauche";
/** Règle d'essai d'un contrat, pour l'écran d'embauche (Parcours). */
export { calculerFinEssai } from "./donnees/finEssai";
export { libelleEssai } from "./donnees/reglesContrat";
/** Intégration (module Parcours, `src/workflows/integration.ts`) : période d'essai lue et renouvelée dans le contrat. */
export { RefusEssai, lireEssais, renouvelerFinEssai, type Essai } from "./donnees/essai";
/** Contrats et avenants à faire signer (module Parcours, `src/workflows/suivi-signature.ts`) et route /api/administration/documents-generes. */
export { DocumentsContractuels, SignaturesEnCours } from "./composants/DocumentsContractuels";
export { genererContratEmbauche } from "./donnees/actionsContractuels";
export { ouvrirDocumentGenere } from "./donnees/contractuels";
/** Certificat de travail (module Parcours, `src/workflows/certificat-travail.ts`). */
export { certificatsDisponibles, contratsATerme, deposerCertificat, lireCertificats, retirerCertificats, retirerCertificatsAVenir } from "./donnees/certificat";
/** Sortie (module Parcours, `src/workflows/sortie.ts`) : date de fin du contrat et de la fiche, dans la transaction de l'appelant. */
export {
  RefusSortie,
  annulerFinContrat,
  enregistrerFinContrat,
  lireFinsContrat,
  listerSalariesSortants,
  type SalarieSortant,
} from "./donnees/sortie";
