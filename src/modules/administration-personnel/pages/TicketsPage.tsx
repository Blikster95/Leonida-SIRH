import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EnteteMesEchanges } from "@/core/alertes/EnteteMesEchanges";
import { exigerUtilisateur, type Utilisateur } from "@/core/auth/session";
import { ListeTickets } from "../composants/aLaDemande";
import { BoutonNouvelleDemande } from "../composants/BoutonNouvelleDemande";
import { accesContrats, exigerAccesContrats } from "../donnees/contrats";
import { lireReferentiels } from "../donnees/referentiels";
import { TICKETS_PERSO, TICKETS_RH, type EspaceTickets } from "../donnees/reglesTickets";
import { lireTickets } from "../donnees/tickets";

export const metadata: Metadata = { title: "Mes tickets" };

/**
 * `nouveau` : formulaire déjà ouvert. `question` (lien de l'assistant, `src/core/assistant/moteur.ts`) : catégorie des questions libres ;
 * `demande` : formulaire vierge.
 */
type Params = { onglet?: string; page?: string; espace?: string; perimetre?: string; nouveau?: string };
type Props = { searchParams: Promise<Params> };

/** Liste paginée d'une vue de tickets (en-tête de page laissé à l'appelant). */
async function SectionTickets({ u, espace, p }: { u: Utilisateur; espace: EspaceTickets; p: Params }) {
  const onglet = p.onglet === "clotures" ? "CLOTURES" : "OUVERTS";
  const tous = espace === "RH" && u.role === "RH_ADMIN" && p.perimetre === "tous";
  const question = espace === "PERSO" && p.nouveau === "question";
  const demande = espace === "PERSO" && p.nouveau === "demande";
  const page = Number.parseInt(p.page ?? "1", 10);
  const [liste, refs] = await Promise.all([lireTickets(u, espace, onglet, Number.isSafeInteger(page) ? page : 1, tous), lireReferentiels()]);
  return (
    <>
      <p className="mb-6 text-sm text-texte-2">
        {espace === "RH"
          ? "Demandes ouvertes par les salariés dont vous êtes RH référent ou RRH référent sur le contrat en vigueur."
          : "Posez toute question à votre service RH (paie, contrat, congés, situation personnelle…), sans document à joindre, et suivez ses réponses."}
      </p>
      <ListeTickets key={`${espace}-${onglet}-${tous}-${question}-${demande}`} question={question} demande={demande} liste={liste} onglet={onglet} espace={espace} admin={u.role === "RH_ADMIN"} tous={tous} categories={refs.tickets} />
    </>
  );
}

/** « Mes échanges > Mes tickets » (tous les salariés) : ouverture et suivi de ses propres tickets RH. */
export default async function MesTicketsPage({ searchParams }: Props) {
  const u = await exigerUtilisateur();
  return (
    <div className="max-w-6xl">
      <EnteteMesEchanges actif="tickets" />
      <SectionTickets u={u} espace="PERSO" p={await searchParams} />
    </div>
  );
}

/**
 * « Suivi ticket » de la brique Communication (service RH et RH_ADMIN) : tickets des salariés dont l'utilisateur est
 * RH référent ou RRH référent ; RH_ADMIN peut élargir à « Tous » (`?perimetre=tous`).
 */
export async function SuiviTickets({ searchParams }: Props) {
  const u = await exigerAccesContrats();
  return <SectionTickets u={u} espace="RH" p={await searchParams} />;
}

/**
 * « Nouvelle demande » de la brique Communication : ticket au nom du compte connecté, créé sans quitter l'écran affiché.
 * Les référentiels, lus une fois par requête, sont ceux que la section affichée lit déjà.
 */
export async function NouvelleDemande({ principal, repere, children }: { principal: boolean; repere: string; children?: React.ReactNode }) {
  await exigerAccesContrats();
  const { tickets } = await lireReferentiels();
  return <BoutonNouvelleDemande categories={tickets} principal={principal} repere={repere}>{children}</BoutonNouvelleDemande>;
}

/** Ancienne adresse « /administration/tickets » : service RH vers Communication, sinon (ou `?espace=perso`) Mes échanges. */
export async function VersTickets({ searchParams }: Props) {
  const [u, p] = await Promise.all([exigerUtilisateur(), searchParams]);
  const q = new URLSearchParams();
  if (p.onglet === "clotures") q.set("onglet", "clotures");
  const base = accesContrats(u) && p.espace !== "perso" ? TICKETS_RH : TICKETS_PERSO;
  redirect(q.size ? `${base}?${q}` : base);
}
