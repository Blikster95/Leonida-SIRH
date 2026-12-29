"use client";

import dynamic from "next/dynamic";
import { ChargementContenu } from "@/core/navigation/Chargement";

/**
 * Gros composants interactifs de l'ADP, chacun dans son propre fichier JavaScript, téléchargé seulement par l'écran qui l'affiche.
 * Les pages les importent d'ici, jamais directement : l'`index.ts` du module réunit toutes ses pages, et un import direct
 * alourdirait donc chaque route qui passe par lui (Mes échanges, Vue globale, Communication, redirections).
 * Rendu serveur conservé (pas de `ssr: false`) : le contenu est dans le HTML, que les visites guidées lisent par `fetch`.
 * Le squelette ne paraît que si le fichier n'est pas encore arrivé, lors d'un changement d'écran.
 */
const loading = ChargementContenu;

export const Annuaire = dynamic(() => import("./Annuaire").then((m) => m.Annuaire), { loading });
export const DocumentsAdministratifs = dynamic(() => import("./DocumentsAdministratifs").then((m) => m.DocumentsAdministratifs), { loading });
export const DocumentsSalarie = dynamic(() => import("./DocumentsSalarie").then((m) => m.DocumentsSalarie), { loading });
export const ExportMasse = dynamic(() => import("./ExportMasse").then((m) => m.ExportMasse), { loading });
export const FileDocumentsSalaries = dynamic(() => import("./FileDocumentsSalaries").then((m) => m.FileDocumentsSalaries), { loading });
export const FilTicket = dynamic(() => import("./FilTicket").then((m) => m.FilTicket), { loading });
export const GestionContrat = dynamic(() => import("./GestionContrat").then((m) => m.GestionContrat), { loading });
export const GestionDossier = dynamic(() => import("./GestionDossier").then((m) => m.GestionDossier), { loading });
export const GestionProtection = dynamic(() => import("./GestionProtection").then((m) => m.GestionProtection), { loading });
export const ImportMasse = dynamic(() => import("./ImportMasse").then((m) => m.ImportMasse), { loading });
export const LigneContractuel = dynamic(() => import("./LigneContractuel").then((m) => m.LigneContractuel), { loading });
export const ListeTickets = dynamic(() => import("./ListeTickets").then((m) => m.ListeTickets), { loading });
export const MesDemandesDocuments = dynamic(() => import("./MesDemandesDocuments").then((m) => m.MesDemandesDocuments), { loading });
export const SuiviDemandesDocuments = dynamic(() => import("./SuiviDemandesDocuments").then((m) => m.SuiviDemandesDocuments), { loading });
export const SuiviEvenements = dynamic(() => import("./SuiviEvenements").then((m) => m.SuiviEvenements), { loading });
