"use server";

import type { PoolClient } from "pg";
import { revalidatePath } from "next/cache";
import { db, enTransaction } from "@/core/db";
import { exigerUtilisateur } from "@/core/auth/session";
import { acquitterPourTous, creerAlerte, type Niveau } from "@/core/alertes";
import { nomPropre } from "@/core/auth/identite";
import { lireReferents, signatureValide } from "./documents";
import { TAILLE_MAX_DOCUMENT, TAILLE_MORCEAU_DOCUMENT, erreurFichier, typeDocument } from "./reglesDocuments";
import { lireReferentiels } from "./referentiels";
import { codeAutorise, libelleDe } from "./reglesReferentiels";
import { LONGUEUR_CORPS, LONGUEUR_OBJET, TICKETS_PERSO, TICKETS_RH, type ResultatTicket } from "./reglesTickets";
import { lireAccesTicket } from "./tickets";
import { idPositif } from "@/core/outils";

type Resultat<T = object> = ({ ok: true } & T) | { ok: false; erreur: string };

const texte = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max + 1);

/** Une alerte ne doit jamais faire échouer l'action déjà enregistrée : l'échec est journalisé. */
async function alerter(destinataires: number[], niveau: Niveau, intitule: string, lien: string, corps: string) {
  for (const destinataire of destinataires) {
    try {
      // Action attendue (pastille orange du menu), sauf une validation (verte), simple information.
      await creerAlerte({ destinataire, module: "ADP", niveau, intitule: intitule.slice(0, 200), lien, corps, pastille: niveau !== "VERT" });
    } catch (e) {
      console.error("alerte ticket RH", destinataire, e);
    }
  }
}

const actualiser = (id?: number) => {
  for (const base of [TICKETS_RH, TICKETS_PERSO]) {
    revalidatePath(base);
    if (id) revalidatePath(`${base}/${id}`);
  }
  // Pastilles orange du menu latéral (tickets à traiter, réponses non lues).
  revalidatePath("/", "layout");
};

/* ---------- Pièce jointe : déclarée, envoyée par morceaux de 512 Kio, contrôlée, puis rattachée au message ---------- */

export async function commencerPieceTicket(nom_fichier: string, taille: number): Promise<Resultat<{ id: number }>> {
  const u = await exigerUtilisateur();
  const nom = String(nom_fichier ?? "").trim().replace(/[\\/]/g, "_").slice(0, 200);
  const octets = Number(taille);
  const erreur = erreurFichier({ name: nom, size: Number.isSafeInteger(octets) ? octets : 0 });
  if (erreur || !nom) return { ok: false, erreur: erreur ?? "Fichier invalide." };
  // Envois jamais rattachés depuis plus de 24 h : effacés au passage.
  await db().query("delete from public.adp_tickets_pieces where id_message is null and cree_le < now() - interval '24 hours'");
  const { rows } = await db().query<{ id: number }>(
    `insert into public.adp_tickets_pieces (depose_par, nom_fichier, type_mime, taille_octets) values ($1, $2, $3, $4) returning id::int`,
    [u.id, nom, typeDocument(nom), octets],
  );
  return { ok: true, id: rows[0].id };
}

export async function ajouterMorceauPieceTicket(f: FormData): Promise<Resultat> {
  const u = await exigerUtilisateur();
  const id = idPositif(f.get("id"));
  const rang = Number(f.get("rang"));
  const morceau = f.get("morceau");
  if (!id || !Number.isSafeInteger(rang) || rang < 0 || !(morceau instanceof Blob)) return { ok: false, erreur: "Envoi du fichier invalide." };
  if (morceau.size === 0 || morceau.size > TAILLE_MORCEAU_DOCUMENT) return { ok: false, erreur: "Morceau de fichier invalide." };
  const contenu = Buffer.from(await morceau.arrayBuffer());
  const { rowCount } = await db().query(
    `insert into public.adp_tickets_pieces_morceaux (id_piece, rang, contenu)
     select x.id, $2::int, $3::bytea from public.adp_tickets_pieces x
      where x.id = $1 and x.depose_par = $4 and not x.complet and x.id_message is null
        and $2::int = (select count(*) from public.adp_tickets_pieces_morceaux k where k.id_piece = x.id)
        and (select coalesce(sum(octet_length(k.contenu)), 0) from public.adp_tickets_pieces_morceaux k where k.id_piece = x.id) + $5::int <= x.taille_octets`,
    [id, rang, contenu, u.id, contenu.length],
  );
  return rowCount ? { ok: true } : { ok: false, erreur: "Le fichier dépasse la taille annoncée ou l'envoi a expiré." };
}

/** Contrôle du fichier complet (taille exacte, 10 Mo, signature PDF / JPG / PNG) ; supprimé s'il est invalide. */
export async function finaliserPieceTicket(id: number): Promise<Resultat> {
  const u = await exigerUtilisateur();
  const idp = idPositif(id);
  if (!idp) return { ok: false, erreur: "Pièce jointe introuvable." };
  const { rows } = await db().query<{ type_mime: string; taille_octets: number; recu: string; debut: Buffer | null }>(
    `select x.type_mime, x.taille_octets,
            (select coalesce(sum(octet_length(k.contenu)), 0) from public.adp_tickets_pieces_morceaux k where k.id_piece = x.id) as recu,
            (select substring(k.contenu from 1 for 8) from public.adp_tickets_pieces_morceaux k where k.id_piece = x.id and k.rang = 0) as debut
       from public.adp_tickets_pieces x where x.id = $1 and x.depose_par = $2 and x.id_message is null`,
    [idp, u.id],
  );
  const x = rows[0];
  if (!x) return { ok: false, erreur: "Cet envoi n'existe plus : recommencez." };
  const erreur =
    Number(x.recu) !== x.taille_octets || x.taille_octets > TAILLE_MAX_DOCUMENT
      ? "Le fichier n'a pas été reçu en entier : recommencez."
      : !x.debut || !signatureValide(x.debut, x.type_mime)
        ? "Le contenu du fichier ne correspond pas à un PDF, JPG ou PNG valide."
        : null;
  if (erreur) {
    await db().query("delete from public.adp_tickets_pieces where id = $1", [idp]);
    return { ok: false, erreur };
  }
  await db().query("update public.adp_tickets_pieces set complet = true where id = $1", [idp]);
  return { ok: true };
}

export async function abandonnerPieceTicket(id: number): Promise<void> {
  const u = await exigerUtilisateur();
  const idp = idPositif(id);
  if (idp) await db().query("delete from public.adp_tickets_pieces where id = $1 and depose_par = $2 and id_message is null", [idp, u.id]);
}

/** Rattache la pièce jointe complète de l'utilisateur au message ; faux si elle n'est pas (ou plus) disponible. */
async function rattacher(client: PoolClient, piece: number | null, message: number, auteur: number) {
  if (!piece) return true;
  const { rowCount } = await client.query(
    "update public.adp_tickets_pieces set id_message = $2 where id = $1 and depose_par = $3 and complet and id_message is null",
    [piece, message, auteur],
  );
  return rowCount === 1;
}

/** Lecture d'un morceau de pièce jointe : toute personne ayant accès au ticket. */
export async function lireMorceauPieceTicket(id: number, rang: number): Promise<Resultat<{ base64: string }>> {
  const u = await exigerUtilisateur();
  const idp = idPositif(id);
  if (!idp || !Number.isSafeInteger(rang) || rang < 0) return { ok: false, erreur: "Pièce jointe introuvable." };
  const { rows } = await db().query<{ id_ticket: number; contenu: Buffer }>(
    `select m.id_ticket::int, k.contenu from public.adp_tickets_pieces x
       join public.adp_tickets_messages m on m.id = x.id_message
       join public.adp_tickets_pieces_morceaux k on k.id_piece = x.id and k.rang = $2
      where x.id = $1 and x.complet`,
    [idp, rang],
  );
  const r = rows[0];
  if (!r || !(await lireAccesTicket(u, r.id_ticket))) return { ok: false, erreur: "Pièce jointe introuvable ou inaccessible." };
  return { ok: true, base64: r.contenu.toString("base64") };
}

/* ---------- Tickets ---------- */

/**
 * Ouverture d'un ticket par le salarié connecté (catégorie, objet, message, pièce jointe facultative) ;
 * alerte orange à son RH référent et à son RRH référent.
 */
export async function creerTicket(brut: { categorie: string; objet: string; message: string; piece: number | null }): Promise<ResultatTicket> {
  const u = await exigerUtilisateur();
  // Catégories actives du Paramétrage uniquement.
  const { tickets: categories } = await lireReferentiels();
  if (!brut || !codeAutorise(categories, String(brut.categorie ?? ""))) return { ok: false, erreur: "Choisissez la catégorie du ticket." };
  const objet = texte(brut.objet, LONGUEUR_OBJET);
  const corps = texte(brut.message, LONGUEUR_CORPS);
  if (!objet) return { ok: false, erreur: "Saisissez l'objet du ticket." };
  if (objet.length > LONGUEUR_OBJET) return { ok: false, erreur: `L'objet ne peut pas dépasser ${LONGUEUR_OBJET} caractères.` };
  if (!corps) return { ok: false, erreur: "Saisissez le message détaillé." };
  if (corps.length > LONGUEUR_CORPS) return { ok: false, erreur: `Le message ne peut pas dépasser ${LONGUEUR_CORPS} caractères.` };
  const piece = brut.piece === null ? null : idPositif(brut.piece);
  const { rows: ref } = await db().query<{ rh: number | null; rrh: number | null }>(
    `select p.rh_referent_id as rh, p.rrh_referent_id as rrh from public.collaborateurs c
       left join lateral (select x.rh_referent_id, x.rrh_referent_id from public.adp_periodes_contrat x, (select (now() at time zone 'Europe/Paris')::date as jour) j
          where x.id_collaborateur = c.id_collaborateur
          order by (x.date_debut <= j.jour) desc, case when x.date_debut <= j.jour then x.date_debut end desc nulls last, x.date_debut, x.id desc limit 1) p on true
      where c.id_collaborateur = $1`,
    [u.id],
  );
  const id = await enTransaction(async (client) => {
    const { rows } = await client.query<{ id: number }>(
      `insert into public.adp_tickets (matricule_salarie, rh_referent_id, rrh_referent_id, categorie, objet)
       values ($1, $2, $3, $4, $5) returning id::int`,
      [u.id, ref[0]?.rh ?? null, ref[0]?.rrh ?? null, brut.categorie, objet],
    );
    const t = rows[0].id;
    const { rows: m } = await client.query<{ id: number }>(
      "insert into public.adp_tickets_messages (id_ticket, auteur, corps) values ($1, $2, $3) returning id::int",
      [t, u.id, corps],
    );
    if (!(await rattacher(client, piece, m[0].id, u.id))) throw new Error("PIECE");
    return t;
  }).catch((e: Error) => (e.message === "PIECE" ? null : Promise.reject(e)));
  if (id === null) return { ok: false, erreur: "La pièce jointe n'est plus disponible : joignez-la à nouveau." };
  actualiser(id);
  const qui = `${u.prenom} ${nomPropre(u.nom)}`;
  await alerter(
    await lireReferents(u.id),
    "ORANGE",
    `Nouveau ticket RH ouvert par ${qui} : ${objet}`,
    `${TICKETS_RH}/${id}`,
    `${qui} (matricule ${u.id}) a ouvert un ticket « ${libelleDe(categories, brut.categorie)} » :\n${objet}\n\nRépondez-lui dans Communication > Suivi ticket.`,
  );
  return { ok: true, id, message: "Ticket ouvert : votre RH référent et votre RRH référent sont notifiés." };
}

/**
 * Réponse dans le fil d'un ticket non clôturé (demandeur ou service RH), avec pièce jointe facultative.
 * Réponse RH : statut « En attente de réponse » et alerte orange au salarié ; réponse du salarié : « En cours »
 * (sauf ticket encore sans réponse RH, qui reste « Ouvert ») et alerte orange à ses référents.
 * Celui qui répond a lu le fil : les notifications de son côté du ticket passent en lu (pour tous les RH côté RH).
 */
export async function repondreTicket(id: number, message: string, piece: number | null): Promise<ResultatTicket> {
  const u = await exigerUtilisateur();
  const idt = idPositif(id);
  if (!idt) return { ok: false, erreur: "Ticket introuvable." };
  const acces = await lireAccesTicket(u, idt);
  if (!acces) return { ok: false, erreur: "Ticket introuvable ou inaccessible." };
  if (acces.ticket.statut === "CLOTURE") return { ok: false, erreur: "Ce ticket est clôturé : aucune réponse n'est possible." };
  const corps = texte(message, LONGUEUR_CORPS);
  if (!corps) return { ok: false, erreur: "Saisissez votre réponse." };
  if (corps.length > LONGUEUR_CORPS) return { ok: false, erreur: `La réponse ne peut pas dépasser ${LONGUEUR_CORPS} caractères.` };
  const idPiece = piece === null ? null : idPositif(piece);
  const salarie = acces.role === "SALARIE";
  const ok = await enTransaction(async (client) => {
    const { rowCount } = await client.query(
      `update public.adp_tickets
          set date_maj = now(),
              statut = case when $2 then (case when statut = 'OUVERT' then 'OUVERT' else 'EN_COURS' end) else 'EN_ATTENTE_REPONSE' end
        where id = $1 and statut <> 'CLOTURE'`,
      [idt, salarie],
    );
    if (!rowCount) return "CLOS" as const;
    const { rows: m } = await client.query<{ id: number }>(
      "insert into public.adp_tickets_messages (id_ticket, auteur, corps) values ($1, $2, $3) returning id::int",
      [idt, u.id, corps],
    );
    if (!(await rattacher(client, idPiece, m[0].id, u.id))) throw new Error("PIECE");
    return "OK" as const;
  }).catch((e: Error) => (e.message === "PIECE" ? ("PIECE" as const) : Promise.reject(e)));
  if (ok === "CLOS") return { ok: false, erreur: "Ce ticket vient d'être clôturé : aucune réponse n'est possible." };
  if (ok === "PIECE") return { ok: false, erreur: "La pièce jointe n'est plus disponible : joignez-la à nouveau." };
  actualiser(idt);
  const t = acces.ticket;
  await acquitterPourTous("ADP", salarie ? [`${TICKETS_PERSO}/${idt}`] : [`${TICKETS_RH}/${idt}`]);
  if (salarie) {
    const qui = `${t.prenom} ${nomPropre(t.nom)}`;
    await alerter(await lireReferents(t.matricule), "ORANGE", `Nouvelle réponse de ${qui} sur le ticket : ${t.objet}`, `${TICKETS_RH}/${idt}`,
      `${qui} a répondu sur le ticket ${t.numero_ticket} « ${t.objet} ».`);
  } else {
    await alerter([t.matricule], "ORANGE", `Nouvelle réponse de votre service RH sur le ticket : ${t.objet}`, `${TICKETS_PERSO}/${idt}`,
      `Le service RH a répondu sur votre ticket ${t.numero_ticket} « ${t.objet} ».\nRetrouvez l'échange dans Mes échanges > Mes tickets.`);
  }
  return { ok: true, message: "Réponse envoyée." };
}

/** Clôture par le salarié demandeur ou le service RH (référent ou RH_ADMIN) : statut « Clôturé » et date de clôture. */
export async function cloturerTicket(id: number): Promise<ResultatTicket> {
  const u = await exigerUtilisateur();
  const idt = idPositif(id);
  if (!idt) return { ok: false, erreur: "Ticket introuvable." };
  if (!(await lireAccesTicket(u, idt))) return { ok: false, erreur: "Ticket introuvable ou inaccessible." };
  const { rowCount } = await db().query(
    "update public.adp_tickets set statut = 'CLOTURE', date_cloture = now(), date_maj = now(), cloture_par = $2 where id = $1 and statut <> 'CLOTURE'",
    [idt, u.id],
  );
  if (!rowCount) return { ok: false, erreur: "Ce ticket est déjà clôturé." };
  // Ticket clos : plus rien à traiter côté RH ; le salarié garde la notification d'une réponse RH non lue.
  await acquitterPourTous("ADP", [`${TICKETS_RH}/${idt}`]);
  actualiser(idt);
  return { ok: true, message: "Ticket clôturé : il est désormais dans le sous-onglet « Clôturés »." };
}

