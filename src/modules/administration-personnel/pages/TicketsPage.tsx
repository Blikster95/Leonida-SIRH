import type { Metadata } from "next";
import { exigerUtilisateur } from "@/core/auth/session";
import { ListeTickets } from "../composants/ListeTickets";
import { accesContrats } from "../donnees/contrats";
import { lireTickets } from "../donnees/tickets";
import { lireReferentiels } from "../donnees/referentiels";

export const metadata: Metadata = { title: "Ticket" };

type Props = { searchParams: Promise<{ onglet?: string; page?: string; espace?: string; perimetre?: string }> };

/**
 * Onglet « Ticket » (tous les salariés). Un salarié voit ses propres tickets ; le service RH voit par défaut les tickets
 * des salariés dont il est RH référent ou RRH référent (`?espace=perso` : ses propres tickets).
 */
export default async function TicketsPage({ searchParams }: Props) {
  const u = await exigerUtilisateur();
  const p = await searchParams;
  const rh = accesContrats(u);
  const espace = rh && p.espace !== "perso" ? "RH" : "PERSO";
  const onglet = p.onglet === "clotures" ? "CLOTURES" : "OUVERTS";
  const tous = espace === "RH" && u.role === "RH_ADMIN" && p.perimetre === "tous";
  const page = Number.parseInt(p.page ?? "1", 10);
  const liste = await lireTickets(u, espace, onglet, Number.isSafeInteger(page) ? page : 1, tous);
  return (
    <>
      <h1 className="font-titre text-2xl font-semibold">Ticket</h1>
      <p className="mt-1 mb-6 text-sm text-texte-2">
        {espace === "RH"
          ? "Demandes ouvertes par les salariés dont vous êtes RH référent ou RRH référent sur le contrat en vigueur."
          : "Posez vos questions à votre service RH et suivez leurs réponses."}
      </p>
      <ListeTickets key={`${espace}-${onglet}-${tous}`} liste={liste} onglet={onglet} espace={espace} rh={rh} admin={u.role === "RH_ADMIN"} tous={tous} categories={(await lireReferentiels()).tickets} />
    </>
  );
}
