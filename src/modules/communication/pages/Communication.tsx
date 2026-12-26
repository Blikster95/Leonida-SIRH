import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FileCheck2, LifeBuoy, Plus } from "lucide-react";
import { ChargementModule } from "@/core/navigation/ChargementModule";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { lirePastillesMenu, totalPastilles } from "@/core/navigation/pastilles";
import { SuiviDocuments, SuiviTickets, TicketSuivi } from "@/workflows/briques-adp";
import { VisiteGuidee } from "../composants/VisiteGuidee";
import { exigerAccesCommunication } from "../donnees/droits";
import { ecranDocuments, ecranTickets, type ParamsCommunication } from "../donnees/ecran";
import { construireVisite, type EcranCommunication } from "../donnees/fichesUtilisation";

/** Titre de l'onglet du navigateur pour le détail d'un ticket (numéro et objet). */
export { generateMetadataTicket } from "@/workflows/briques-adp";

export const COMMUNICATION = "/communication";

const ONGLETS = [
  { cle: "tickets", libelle: "Suivi ticket", href: `${COMMUNICATION}/tickets`, icone: LifeBuoy },
  { cle: "documents", libelle: "Suivi document", href: `${COMMUNICATION}/documents`, icone: FileCheck2 },
] as const;
type CleOnglet = (typeof ONGLETS)[number]["cle"];

/** Formulaire de ticket de « Mes échanges > Mes tickets », déjà ouvert : la demande est faite au nom du compte connecté. */
const NOUVELLE_DEMANDE = "/mes-echanges/tickets?nouveau=demande";

const TITRE = "Communication";
const SOUS_TITRE = "Suivi des tickets RH et des pièces justificatives des salariés";

/** Squelette du module (`loading.tsx`) : titre et onglets réels, identiques pour tous les profils autorisés. */
export function ChargementCommunication() {
  return <ChargementModule className="max-w-7xl" titre={TITRE} sousTitre={SOUS_TITRE} onglets={ONGLETS.map(({ cle, libelle, icone: Icone }) => ({ cle, libelle, icone: <Icone size={16} aria-hidden="true" /> }))} />;
}

type Recherche = { searchParams: Promise<ParamsCommunication> };

/** Titre, visite guidée et barre des 2 sous-onglets de la brique, communs à toutes ses pages. */
async function Cadre({ actif, ecran, children }: { actif: CleOnglet; ecran: EcranCommunication; children: React.ReactNode }) {
  const u = await exigerAccesCommunication();
  // Pastilles orange : mêmes compteurs que l'entrée « Communication » du menu (tickets et documents à traiter).
  const pastilles = await lirePastillesMenu(u.id);
  // Un seul bouton principal par écran : « Demander un document » et « Envoyer » le restent sur les leurs.
  const principal = ecran === "tickets" || ecran === "tickets-clotures";
  const onglets = ONGLETS.map((o) => ({ ...o, pastille: totalPastilles(pastilles, o.href) }));
  return (
    <div className="max-w-7xl">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="mb-1 font-titre text-2xl font-semibold">{TITRE}</h1>
          <p className="text-sm text-texte-2">{SOUS_TITRE}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <VisiteGuidee etapes={construireVisite(u.role, u.code_service, ecran)} page={ecran} />
          <LienSurvol
            href={NOUVELLE_DEMANDE}
            data-tour="communication-nouvelle-demande"
            title="Poser une question au service RH, en votre nom"
            className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-medium ${
              principal ? "degrade-action text-white" : "border border-bord-champ text-texte hover:bg-surface-2"
            }`}
          >
            <Plus size={16} aria-hidden="true" /> Nouvelle demande
          </LienSurvol>
        </div>
      </header>
      <div data-tour="communication-onglets">
        <OngletsHorizontaux onglets={onglets} actif={actif} libelle="Rubriques de la communication" />
      </div>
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
    <Cadre actif="tickets" ecran={ecranTickets(await searchParams)}>
      <SuiviTickets searchParams={searchParams} />
    </Cadre>
  );
}

/** Détail d'un ticket suivi, dans le sous-onglet « Suivi ticket ». */
export async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Cadre actif="tickets" ecran="ticket">
      <TicketSuivi params={params} />
    </Cadre>
  );
}

/** « Suivi document » : file de validation des justificatifs déposés. */
export async function SuiviDocumentsPage({ searchParams }: Recherche) {
  return (
    <Cadre actif="documents" ecran={ecranDocuments(await searchParams)}>
      <SuiviDocuments searchParams={searchParams} />
    </Cadre>
  );
}
