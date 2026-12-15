import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigerUtilisateur } from "@/core/auth/session";
import { FilTicket } from "../composants/FilTicket";
import { analyserId } from "../donnees/collaborateurs";
import { lireTicket } from "../donnees/tickets";
import { lireReferentiels } from "../donnees/referentiels";

type Props = { params: Promise<{ id: string }> };

async function charger(params: Props["params"]) {
  const u = await exigerUtilisateur();
  const id = analyserId((await params).id);
  return { u, ticket: id === null ? null : await lireTicket(u, id) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ticket } = await charger(params);
  return { title: ticket ? `${ticket.numero_ticket} · ${ticket.objet}` : "Ticket introuvable" };
}

/** Détail d'un ticket : le salarié demandeur, son RH référent / RRH référent ou RH_ADMIN ; 404 pour tout autre. */
export default async function TicketPage({ params }: Props) {
  const { u, ticket } = await charger(params);
  if (!ticket) notFound();
  return <FilTicket key={ticket.id} ticket={ticket} idConnecte={u.id} categories={(await lireReferentiels()).tickets} />;
}
