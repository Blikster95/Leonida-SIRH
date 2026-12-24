import "server-only";
import { cache } from "react";
import { db } from "@/core/db";
import { apresReponseUneFoisParJour } from "@/core/outils/quotidien";
import { nomPropre } from "@/core/auth/identite";
import { PRESENT } from "@/core/auth/session";
import {
  HEURES_PJ_BROUILLON,
  JOURS_CORBEILLE,
  type Alerte,
  type Envoi,
  type Message,
  type ModuleOrigine,
  type Niveau,
  type PersonneActive,
  type PieceJointe,
} from "./types";

type Ligne = {
  id: string;
  module: ModuleOrigine | null;
  niveau: Niveau | null;
  intitule: string;
  lien: string;
  genere_le: Date;
  lu: boolean;
  exp_prenom: string | null;
  exp_nom: string | null;
  nb_pj: number;
};
type PersonneSql = { id: number; prenom: string; nom: string; actif: boolean };
type LigneMessage = Ligne & {
  corps: string;
  exp_id: number | null;
  exp_actif: boolean | null;
  liste_a: PersonneSql[];
  liste_cc: PersonneSql[];
  liste_cci: PersonneSql[];
  pj: PieceJointe[];
  supprime: boolean;
};

const FORMAT = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** « 04/12/2026 à 14:03:22 », heure de Paris. */
function formaterDateHeure(d: Date): string {
  const p = Object.fromEntries(FORMAT.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} à ${p.hour}:${p.minute}:${p.second}`;
}

const nomComplet = (prenom: string, nom: string) => `${prenom} ${nomPropre(nom)}`;
const versPersonne = (p: PersonneSql): PersonneActive => ({ id: p.id, nom: nomComplet(p.prenom, p.nom), actif: p.actif });

const versAlerte = (l: Ligne): Alerte => ({
  id: Number(l.id),
  module: l.module,
  niveau: l.niveau,
  intitule: l.intitule,
  lien: l.lien,
  genereLe: formaterDateHeure(l.genere_le),
  lu: l.lu,
  expediteur: l.exp_prenom && l.exp_nom ? nomComplet(l.exp_prenom, l.exp_nom) : null,
  nbPiecesJointes: Number(l.nb_pj ?? 0),
});

/** Personnes (JSON) dont l'id figure dans le tableau SQL `tableau`, dans l'ordre du tableau. */
const personnes = (tableau: string) =>
  `coalesce((select json_agg(json_build_object('id', c.id_collaborateur, 'prenom', c.prenom, 'nom', c.nom, 'actif', ${PRESENT})
                             order by array_position(${tableau}, c.id_collaborateur))
               from public.collaborateurs c where c.id_collaborateur = any (${tableau})), '[]')`;

/** Pièces jointes (JSON) d'un envoi. */
const piecesJointes = (envoi: string) =>
  `coalesce((select json_agg(json_build_object('id', p.id, 'nom', p.nom, 'type', p.type_mime, 'taille', p.taille,
                                               'morceaux', (select count(*) from public.messages_pj_morceaux k where k.id_piece = p.id))
                             order by p.id)
               from public.messages_pieces_jointes p where p.id_envoi = ${envoi}), '[]')`;
const nbPiecesJointes = (envoi: string) =>
  `(select count(*)::int from public.messages_pieces_jointes p where p.id_envoi = ${envoi})`;

const SELECT = `select a.id, a.module, a.niveau, a.intitule, a.lien, a.genere_le, a.lu,
                       e.prenom as exp_prenom, e.nom as exp_nom, ${nbPiecesJointes("a.id_envoi")} as nb_pj
                  from public.alertes a
                  left join public.collaborateurs e on e.id_collaborateur = a.id_expediteur`;
const DANS_CORBEILLE = `a.deleted_at is not null and a.deleted_at > now() - interval '${JOURS_CORBEILLE} days'`;

/** Alertes en corbeille depuis plus de 30 jours, et pièces jointes de brouillons jamais envoyés depuis plus de 24 h. */
async function purgerCorbeille() {
  await db().query(`delete from public.alertes where deleted_at <= now() - interval '${JOURS_CORBEILLE} days'`);
  await db().query(
    `delete from public.messages_pieces_jointes where id_envoi is null and cree_le < now() - interval '${HEURES_PJ_BROUILLON} hours'`,
  );
}

/** Purge après l'envoi de la réponse. Les lectures ne comptent jamais sur elle : chacune exclut elle-même en SQL ce qui est périmé. */
const planifierPurge = () => apresReponseUneFoisParJour("purge-alertes", purgerCorbeille);

/** Notifications et mails non lus, hors corbeille, les plus récents d'abord : seule lecture de la barre supérieure et du menu. */
export const lireNonLus = cache(async (idDestinataire: number): Promise<Alerte[]> => {
  planifierPurge();
  const { rows } = await db().query<Ligne>(
    `${SELECT} where a.id_destinataire = $1 and not a.lu and a.deleted_at is null order by a.genere_le desc, a.id desc`,
    [idDestinataire],
  );
  return rows.map(versAlerte);
});

/** Alertes et mails non supprimés du destinataire, les plus récents d'abord. */
export const lireBoiteReception = cache(async (idDestinataire: number): Promise<Alerte[]> => {
  const { rows } = await db().query<Ligne>(
    `${SELECT} where a.id_destinataire = $1 and a.deleted_at is null order by a.genere_le desc, a.id desc`,
    [idDestinataire],
  );
  return rows.map(versAlerte);
});

/** Alertes en corbeille depuis moins de 30 jours. */
export async function lireCorbeille(idDestinataire: number): Promise<Alerte[]> {
  const { rows } = await db().query<Ligne>(
    `${SELECT} where a.id_destinataire = $1 and ${DANS_CORBEILLE} order by a.deleted_at desc, a.id desc`,
    [idDestinataire],
  );
  return rows.map(versAlerte);
}

/** Message complet (en-têtes, corps, pièces jointes), en boîte de réception ou en corbeille, du destinataire uniquement. */
export async function lireMessage(idDestinataire: number, id: number): Promise<Message | null> {
  const { rows } = await db().query<LigneMessage>(
    `select a.id, a.module, a.niveau, a.intitule, a.lien, a.genere_le, a.lu, a.corps,
            e.prenom as exp_prenom, e.nom as exp_nom, e.id_collaborateur as exp_id,
            ${PRESENT.replaceAll("c.", "e.")} as exp_actif,
            a.deleted_at is not null as supprime,
            -- Mail envoyé depuis la messagerie : destinataires de l'envoi ; sinon (anciens messages) le seul destinataire.
            ${personnes("coalesce(m.ids_a, array[a.id_destinataire])")} as liste_a,
            ${personnes("coalesce(m.ids_cc, a.ids_copie)")} as liste_cc,
            -- Cci : jamais la liste complète, seulement soi-même si l'on a été mis en Cci.
            case when a.type_destinataire = 'CCI' then ${personnes("array[a.id_destinataire]")} else '[]'::json end as liste_cci,
            ${piecesJointes("a.id_envoi")} as pj, ${nbPiecesJointes("a.id_envoi")} as nb_pj
       from public.alertes a
       left join public.messages_envois m on m.id = a.id_envoi
       left join public.collaborateurs e on e.id_collaborateur = a.id_expediteur
      where a.id = $2 and a.id_destinataire = $1 and (a.deleted_at is null or ${DANS_CORBEILLE})`,
    [idDestinataire, id],
  );
  const l = rows[0];
  if (!l) return null;
  return {
    ...versAlerte(l),
    corps: l.corps,
    expediteurPersonne:
      l.exp_id && l.exp_prenom && l.exp_nom
        ? { id: l.exp_id, nom: nomComplet(l.exp_prenom, l.exp_nom), actif: Boolean(l.exp_actif) }
        : null,
    destinataires: l.liste_a.map(versPersonne),
    copies: l.liste_cc.map(versPersonne),
    copiesCachees: l.liste_cci.map(versPersonne),
    piecesJointes: l.pj.map((p) => ({ ...p, id: Number(p.id), morceaux: Number(p.morceaux) })),
    dansCorbeille: l.supprime,
    envoye: false,
  };
}

type LigneEnvoi = { id: string; objet: string; envoye_le: Date; tous: PersonneSql[]; nb_pj: number };

/** Dossier « Envoyés » : messages envoyés par le salarié connecté, les plus récents d'abord. */
export async function lireEnvoyes(idExpediteur: number): Promise<Envoi[]> {
  const { rows } = await db().query<LigneEnvoi>(
    `select m.id, m.objet, m.envoye_le, ${nbPiecesJointes("m.id")} as nb_pj,
            ${personnes("(m.ids_a || m.ids_cc || m.ids_cci)")} as tous
       from public.messages_envois m
      where m.id_expediteur = $1
      order by m.envoye_le desc, m.id desc`,
    [idExpediteur],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    objet: r.objet,
    destinataires: r.tous.map((p) => nomComplet(p.prenom, p.nom)).join(", "),
    envoyeLe: formaterDateHeure(r.envoye_le),
    nbPiecesJointes: Number(r.nb_pj),
  }));
}

type LigneEnvoiComplet = {
  id: string;
  objet: string;
  corps: string;
  envoye_le: Date;
  exp_prenom: string;
  exp_nom: string;
  liste_a: PersonneSql[];
  liste_cc: PersonneSql[];
  liste_cci: PersonneSql[];
  pj: PieceJointe[];
};

/** Message envoyé, vu par son expéditeur (Cci compris). */
export async function lireEnvoi(idExpediteur: number, id: number): Promise<Message | null> {
  const { rows } = await db().query<LigneEnvoiComplet>(
    `select m.id, m.objet, m.corps, m.envoye_le, e.prenom as exp_prenom, e.nom as exp_nom,
            ${personnes("m.ids_a")} as liste_a, ${personnes("m.ids_cc")} as liste_cc, ${personnes("m.ids_cci")} as liste_cci,
            ${piecesJointes("m.id")} as pj
       from public.messages_envois m
       join public.collaborateurs e on e.id_collaborateur = m.id_expediteur
      where m.id = $2 and m.id_expediteur = $1`,
    [idExpediteur, id],
  );
  const l = rows[0];
  if (!l) return null;
  const pj = l.pj.map((p) => ({ ...p, id: Number(p.id), morceaux: Number(p.morceaux) }));
  return {
    id: Number(l.id),
    module: null,
    niveau: null,
    intitule: l.objet,
    lien: "/mes-echanges",
    genereLe: formaterDateHeure(l.envoye_le),
    lu: true,
    expediteur: nomComplet(l.exp_prenom, l.exp_nom),
    nbPiecesJointes: pj.length,
    corps: l.corps,
    expediteurPersonne: { id: idExpediteur, nom: nomComplet(l.exp_prenom, l.exp_nom), actif: true },
    destinataires: l.liste_a.map(versPersonne),
    copies: l.liste_cc.map(versPersonne),
    copiesCachees: l.liste_cci.map(versPersonne),
    piecesJointes: pj,
    dansCorbeille: false,
    envoye: true,
  };
}
