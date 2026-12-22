import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FileCheck2, LifeBuoy } from "lucide-react";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { lirePastillesMenu, totalPastilles } from "@/core/navigation/pastilles";
import { SuiviDocuments, SuiviTickets, TicketSuivi } from "@/workflows/briques-adp";
import { exigerAccesCommunication } from "../donnees/droits";

/** Titre de l'onglet du navigateur pour le détail d'un ticket (numéro et objet). */
export { generateMetadataTicket } from "@/workflows/briques-adp";

export const COMMUNICATION = "/communication";

const ONGLETS = [
  { cle: "tickets", libelle: "Suivi ticket", href: `${COMMUNICATION}/tickets`, icone: LifeBuoy },
  { cle: "documents", libelle: "Suivi document", href: `${COMMUNICATION}/documents`, icone: FileCheck2 },
] as const;
type CleOnglet = (typeof ONGLETS)[number]["cle"];

type Recherche = { searchParams: Promise<Record<string, string | undefined>> };

/** Titre et barre des 2 sous-onglets de la brique, communs à toutes ses pages. */
async function Cadre({ actif, children }: { actif: CleOnglet; children: React.ReactNode }) {
  const u = await exigerAccesCommunication();
  // Pastilles orange : mêmes compteurs que l'entrée « Communication » du menu (tickets et documents à traiter).
  const pastilles = await lirePastillesMenu(u.id);
  const onglets = ONGLETS.map((o) => ({ ...o, pastille: totalPastilles(pastilles, o.href) }));
  return (
    <div className="max-w-7xl">
      <h1 className="mb-1 font-titre text-2xl font-semibold">Communication</h1>
      <p className="mb-5 text-sm text-texte-2">Suivi des tickets RH et des pièces justificatives des salariés</p>
      <OngletsHorizontaux onglets={onglets} actif={actif} libelle="Rubriques de la communication" />
      <div className="pt-6">{children}</div>
    </div>
  );
}

export const metadataTickets: Metadata = { title: "Suivi ticket" };
export const metadataDocuments: Metadata = { title: "Suivi document" };

/** `/communication` : premier sous-onglet. */
export function AccueilCommunication(): never {
  redirect(ONGLETS[0].href);
}

/** « Suivi ticket » : tickets des salariés suivis (réponse, statut, clôture dans le détail). */
export async function SuiviTicketsPage({ searchParams }: Recherche) {
  return (
    <Cadre actif="tickets">
      <SuiviTickets searchParams={searchParams} />
    </Cadre>
  );
}

/** Détail d'un ticket suivi, dans le sous-onglet « Suivi ticket ». */
export async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Cadre actif="tickets">
      <TicketSuivi params={params} />
    </Cadre>
  );
}

/** « Suivi document » : file de validation des justificatifs déposés. */
export async function SuiviDocumentsPage({ searchParams }: Recherche) {
  return (
    <Cadre actif="documents">
      <SuiviDocuments searchParams={searchParams} />
    </Cadre>
  );
}
