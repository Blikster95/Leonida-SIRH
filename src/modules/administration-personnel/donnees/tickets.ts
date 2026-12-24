import "server-only";
import { cache } from "react";
import { db } from "@/core/db";
import { salarieConserve } from "@/core/securite";
import type { Utilisateur } from "@/core/auth/session";
import { nomPropre } from "@/core/auth/identite";
import { accesContrats } from "./contrats";
import { PERIODE_EN_VIGUEUR } from "./documents";
import { TAILLE_PAGE } from "./pagination";
import { lireLiensNonLusEnsemble } from "@/core/navigation/pastilles";
import { TICKETS_PERSO, TICKETS_RH, type DetailTicket, type EspaceTickets, type LigneTicket, type MessageTicket, type OngletTickets, type PieceTicket } from "./reglesTickets";

/**
 * Condition d'accès à un ticket `t` (salarié `c`, période en vigueur `p`) pour l'utilisateur $1 :
 * le salarié demandeur, son RH référent ou son RRH référent (service RH), ou RH_ADMIN ($3).
 * $2 : l'utilisateur appartient au service RH / RH_ADMIN.
 */
const ACCES = `(t.matricule_salarie = $1::int or ($2::boolean and ($3::boolean or p.rh_referent_id = $1::int or p.rrh_referent_id = $1::int)))`;
const parametresAcces = (u: Utilisateur) => [u.id, accesContrats(u), u.role === "RH_ADMIN"];

const COLONNES = `t.id::int, t.numero_ticket, c.id_collaborateur as matricule, c.nom, c.prenom, c.code_service, t.categorie, t.objet,
       t.statut, t.date_creation, t.date_maj, t.date_cloture`;

const iso = <T extends LigneTicket>(r: T): T => ({
  ...r,
  date_creation: new Date(r.date_creation).toISOString(),
  date_maj: new Date(r.date_maj).toISOString(),
  date_cloture: r.date_cloture ? new Date(r.date_cloture).toISOString() : null,
});

export type ListeTickets = { lignes: LigneTicket[]; total: number; page: number; compteurs: Record<OngletTickets, number> };

/**
 * Tickets d'un sous-onglet, 10 par page. PERSO : les tickets de l'utilisateur ; RH : ceux des salariés dont il est
 * RH référent ou RRH référent sur la période en vigueur (`tous`, RH_ADMIN uniquement : toute l'entreprise).
 * Ouverts : dernière mise à jour la plus récente d'abord ; clôturés : clôture la plus récente d'abord.
 */
export async function lireTickets(u: Utilisateur, espace: EspaceTickets, onglet: OngletTickets, pageVoulue: number, tous: boolean): Promise<ListeTickets> {
  const rh = espace === "RH" && accesContrats(u);
  const global = rh && tous && u.role === "RH_ADMIN";
  const perimetre = `from public.adp_tickets t
       join public.collaborateurs c on c.id_collaborateur = t.matricule_salarie and ${salarieConserve("c")}
       ${PERIODE_EN_VIGUEUR("c")}
      where ${rh ? "t.matricule_salarie <> $1::int and ($2::boolean or p.rh_referent_id = $1::int or p.rrh_referent_id = $1::int)" : "t.matricule_salarie = $1::int and not $2::boolean"}`;
  // Pastille de ligne : notification non lue de l'utilisateur sur ce ticket (même source que le bandeau du haut).
  const [{ rows: n }, nonLus] = await Promise.all([
    db().query<{ clos: boolean; n: number }>(`select t.statut = 'CLOTURE' as clos, count(*)::int n ${perimetre} group by 1`, [u.id, global]),
    lireLiensNonLusEnsemble(u.id),
  ]);
  const compteurs = { OUVERTS: 0, CLOTURES: 0 };
  for (const r of n) compteurs[r.clos ? "CLOTURES" : "OUVERTS"] = r.n;
  const total = compteurs[onglet];
  const page = Math.min(Math.max(1, pageVoulue), Math.max(1, Math.ceil(total / TAILLE_PAGE)));
  const { rows } = await db().query<LigneTicket>(
    `select ${COLONNES} ${perimetre} and (t.statut = 'CLOTURE') = $3
      order by ${onglet === "OUVERTS" ? "t.date_maj desc" : "t.date_cloture desc"}, t.id desc
      limit ${TAILLE_PAGE} offset $4`,
    [u.id, global, onglet === "CLOTURES", (page - 1) * TAILLE_PAGE],
  );
  const base = rh ? TICKETS_RH : TICKETS_PERSO;
  return { lignes: rows.map((t) => ({ ...iso(t), a_traiter: nonLus.has(`${base}/${t.id}`) })), total, page, compteurs };
}

/** Ticket accessible à l'utilisateur, avec son rôle (demandeur ou service RH) ; null sinon (introuvable ou interdit). */
export async function lireAccesTicket(u: Utilisateur, id: number): Promise<{ ticket: LigneTicket; role: "SALARIE" | "RH" } | null> {
  const { rows } = await db().query<LigneTicket>(
    `select ${COLONNES} from public.adp_tickets t
       join public.collaborateurs c on c.id_collaborateur = t.matricule_salarie and ${salarieConserve("c")}
       ${PERIODE_EN_VIGUEUR("c")}
      where t.id = $4 and ${ACCES}`,
    [...parametresAcces(u), id],
  );
  const t = rows[0];
  return t ? { ticket: iso(t), role: t.matricule === u.id ? "SALARIE" : "RH" } : null;
}

/** Ticket et fil de discussion complet (ordre chronologique), ou null si inaccessible ; lu une fois par requête. */
export const lireTicket = cache(async (u: Utilisateur, id: number): Promise<DetailTicket | null> => {
  const acces = await lireAccesTicket(u, id);
  if (!acces) return null;
  const { rows } = await db().query<
    Omit<MessageTicket, "piece" | "date_envoi" | "auteur_nom"> & { date_envoi: Date; nom: string | null; prenom: string | null; piece: PieceTicket | null }
  >(
    `select m.id::int, m.auteur, a.nom, a.prenom, m.auteur = $2::int as du_salarie, m.corps, m.date_envoi,
            (select json_build_object('id', x.id, 'nom_fichier', x.nom_fichier, 'type_mime', x.type_mime, 'taille_octets', x.taille_octets,
                      'morceaux', (select count(*) from public.adp_tickets_pieces_morceaux k where k.id_piece = x.id))
               from public.adp_tickets_pieces x where x.id_message = m.id and x.complet) as piece
       from public.adp_tickets_messages m
       left join public.collaborateurs a on a.id_collaborateur = m.auteur
      where m.id_ticket = $1
      order by m.date_envoi, m.id`,
    [id, acces.ticket.matricule],
  );
  const messages: MessageTicket[] = rows.map((m) => ({
    id: m.id,
    auteur: m.auteur,
    auteur_nom: m.prenom ? `${m.prenom} ${nomPropre(m.nom ?? "")}` : "Utilisateur supprimé",
    du_salarie: Boolean(m.du_salarie),
    corps: m.corps,
    date_envoi: new Date(m.date_envoi).toISOString(),
    piece: m.piece ? { ...m.piece, id: Number(m.piece.id), morceaux: Number(m.piece.morceaux) } : null,
  }));
  return { ...acces.ticket, messages, role: acces.role };
});
