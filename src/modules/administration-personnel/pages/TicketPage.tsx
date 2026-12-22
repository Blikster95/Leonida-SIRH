import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { acquitterNotifications } from "@/core/alertes/actions";
import { EnteteMesEchanges } from "@/core/alertes/EnteteMesEchanges";
import { exigerUtilisateur } from "@/core/auth/session";
import { AcquitterLecture } from "../composants/AcquitterLecture";
import { FilTicket } from "../composants/FilTicket";
import { analyserId } from "../donnees/collaborateurs";
import { lireReferentiels } from "../donnees/referentiels";
import { TICKETS_PERSO, TICKETS_RH } from "../donnees/reglesTickets";
import { lireTicket } from "../donnees/tickets";

type Props = { params: Promise<{ id: string }> };

/** Le ticket, s'il est accessible : salarié demandeur, son RH référent / RRH référent ou RH_ADMIN (sinon `null`). */
async function charger(params: Props["params"]) {
  const u = await exigerUtilisateur();
  const id = analyserId((await params).id);
  return { u, ticket: id === null ? null : await lireTicket(u, id) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ticket } = await charger(params);
  return { title: ticket ? `${ticket.numero_ticket} · ${ticket.objet}` : "Ticket introuvable" };
}

/** Détail d'un de ses propres tickets, dans Mes échanges ; un ticket suivi en tant que RH est renvoyé vers Communication. */
export default async function MonTicketPage({ params }: Props) {
  const { u, ticket } = await charger(params);
  if (!ticket) notFound();
  if (ticket.role === "RH") redirect(`${TICKETS_RH}/${ticket.id}`);
  return (
    <div className="max-w-6xl">
      <EnteteMesEchanges actif="tickets" />
      {/* Ouverture par le demandeur : ses notifications sur ce ticket sont lues (bandeau et pastille de Mes échanges). */}
      <AcquitterLecture action={acquitterNotifications.bind(null, [`${TICKETS_PERSO}/${ticket.id}`, `/administration/tickets/${ticket.id}`])} />
      <FilTicket key={ticket.id} ticket={ticket} idConnecte={u.id} categories={(await lireReferentiels()).tickets} />
    </div>
  );
}

/** Détail d'un ticket suivi par le service RH (Communication > Suivi ticket) ; son propre ticket reste dans Mes échanges. */
export async function TicketSuivi({ params }: Props) {
  const { u, ticket } = await charger(params);
  if (!ticket) notFound();
  if (ticket.role === "SALARIE") redirect(`${TICKETS_PERSO}/${ticket.id}`);
  return (
    <>
      {/* Ouverture par le RH : ses notifications sur ce ticket sont lues (bandeau, Communication, Suivi ticket). */}
      <AcquitterLecture action={acquitterNotifications.bind(null, [`${TICKETS_RH}/${ticket.id}`, `/administration/tickets/${ticket.id}`])} />
      <FilTicket key={ticket.id} ticket={ticket} idConnecte={u.id} categories={(await lireReferentiels()).tickets} />
    </>
  );
}

/** Ancienne adresse « /administration/tickets/[id] » (notifications déjà envoyées) : renvoi selon le rôle sur le ticket. */
export async function VersTicket({ params }: Props) {
  const { ticket } = await charger(params);
  if (!ticket) notFound();
  redirect(`${ticket.role === "RH" ? TICKETS_RH : TICKETS_PERSO}/${ticket.id}`);
}
