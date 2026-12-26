"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/core/db";
import { exigerUtilisateur, EN_POSTE } from "@/core/auth/session";
import { HEURES_PJ_BROUILLON, JOURS_CORBEILLE, TAILLE_MAX_PJ, TAILLE_MORCEAU, formaterTaille } from "./types";
import { idPositif } from "@/core/outils";

export type EtatEnvoi = { erreur: string } | null;
type Resultat<T = object> = ({ ok: true } & T) | { ok: false; erreur: string };

const MAX_DESTINATAIRES = 100;
/** Pièces jointes de brouillons (non envoyées) en attente, tous brouillons confondus. */
const MAX_EN_ATTENTE = 4 * TAILLE_MAX_PJ;

const identifiants = (f: FormData, cle: string) => [...new Set(f.getAll(cle).map(idPositif).filter((n): n is number => n !== null))];

/**
 * Envoie un vrai message interne (nouveau message ou réponse) : une ligne de boîte de réception par destinataire
 * (À, Cc, Cci), sans module ni niveau, donc jamais dans les pastilles d'alertes ; l'expéditeur le retrouve dans « Envoyés ».
 * Destinataires : salariés encore présents uniquement. Pièces jointes : celles téléversées par l'expéditeur, 25 Mo au total.
 */
export async function envoyerMessage(_: EtatEnvoi, f: FormData): Promise<EtatEnvoi> {
  const u = await exigerUtilisateur();
  // Une personne n'apparaît que dans un champ : À l'emporte sur Cc, Cc sur Cci.
  const a = identifiants(f, "a");
  const cc = identifiants(f, "cc").filter((x) => !a.includes(x));
  const cci = identifiants(f, "cci").filter((x) => !a.includes(x) && !cc.includes(x));
  const tous = [...a, ...cc, ...cci];
  const objet = String(f.get("objet") ?? "").trim();
  const corps = String(f.get("corps") ?? "").replace(/\r\n?/g, "\n").trim();
  const pj = identifiants(f, "pj");

  if (tous.length === 0) return { erreur: "Ajoutez au moins un destinataire (À, Cc ou Cci)." };
  if (tous.length > MAX_DESTINATAIRES) return { erreur: `${MAX_DESTINATAIRES} destinataires au maximum par message.` };
  if (!objet) return { erreur: "L'objet du message est obligatoire." };
  if (Array.from(objet).length > 200) return { erreur: "L'objet ne doit pas dépasser 200 caractères." };
  if (corps.length > 20000) return { erreur: "Le message ne doit pas dépasser 20 000 caractères." };

  const client = await db().connect();
  let idEnvoi: number;
  try {
    await client.query("begin");
    const { rows: presents } = await client.query<{ id: number }>(
      `select c.id_collaborateur as id from public.collaborateurs c where c.id_collaborateur = any ($1::int[]) and ${EN_POSTE}`,
      [tous],
    );
    if (presents.length !== tous.length) {
      await client.query("rollback");
      return { erreur: "Un ou plusieurs destinataires ne font plus partie de l'entreprise : retirez-les puis renvoyez." };
    }
    if (pj.length) {
      // Pièces de l'expéditeur, pas encore envoyées, entièrement téléversées ; verrouillées jusqu'à la fin de l'envoi.
      const { rows } = await client.query<{ id: string; taille: number; recu: string }>(
        `select p.id, p.taille,
                (select coalesce(sum(octet_length(k.contenu)), 0) from public.messages_pj_morceaux k where k.id_piece = p.id) as recu
           from public.messages_pieces_jointes p
          where p.id = any ($1::bigint[]) and p.id_proprietaire = $2 and p.id_envoi is null
            for update`,
        [pj, u.id],
      );
      const total = rows.reduce((s, r) => s + r.taille, 0);
      if (rows.length !== pj.length || rows.some((r) => Number(r.recu) !== r.taille)) {
        await client.query("rollback");
        return { erreur: "Une pièce jointe est incomplète ou n'est plus disponible : retirez-la puis joignez-la de nouveau." };
      }
      if (total > TAILLE_MAX_PJ) {
        await client.query("rollback");
        return { erreur: `Les pièces jointes pèsent ${formaterTaille(total)} : la limite est de 25 Mo par message.` };
      }
    }
    const { rows } = await client.query<{ id: string }>(
      `insert into public.messages_envois (id_expediteur, objet, corps, ids_a, ids_cc, ids_cci)
       values ($1, $2, $3, $4::int[], $5::int[], $6::int[]) returning id`,
      [u.id, objet, corps, a, cc, cci],
    );
    idEnvoi = Number(rows[0].id);
    await client.query(
      `insert into public.alertes (id_destinataire, id_expediteur, ids_copie, intitule, corps, lien, id_envoi, type_destinataire)
       select x.id, $3::int, $4::int[], $5::text, $6::text, '/mes-echanges', $7::bigint, x.type
         from unnest($1::int[], $2::text[]) as x (id, type)`,
      [tous, [...a.map(() => "A"), ...cc.map(() => "CC"), ...cci.map(() => "CCI")], u.id, cc, objet, corps, idEnvoi],
    );
    if (pj.length) {
      await client.query(
        "update public.messages_pieces_jointes set id_envoi = $1 where id = any ($2::bigint[]) and id_proprietaire = $3 and id_envoi is null",
        [idEnvoi, pj, u.id],
      );
    }
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  revalidatePath("/", "layout");
  redirect(`/mes-echanges?vue=envoyes&id=${idEnvoi}`);
}

/** Nom de fichier sans chemin ni caractère de contrôle. */
const nettoyerNom = (nom: string) =>
  Array.from(String(nom ?? "").replace(/[\\/\u0000-\u001f\u007f]/g, "_").trim()).slice(0, 200).join("") || "fichier";
const nettoyerType = (type: string) => {
  const t = String(type ?? "").toLowerCase();
  return /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(t) && t.length <= 100 ? t : "application/octet-stream";
};

/** Déclare une pièce jointe de brouillon avant d'en téléverser les morceaux. */
export async function commencerPieceJointe(nom: string, type: string, taille: number): Promise<Resultat<{ id: number }>> {
  const u = await exigerUtilisateur();
  if (!Number.isSafeInteger(taille) || taille <= 0) return { ok: false, erreur: "Ce fichier est vide." };
  if (taille > TAILLE_MAX_PJ) return { ok: false, erreur: "Ce fichier dépasse à lui seul la limite de 25 Mo par message." };
  const { rows: attente } = await db().query<{ total: string }>(
    // Brouillons périmés exclus : ils peuvent attendre la purge quotidienne sans bloquer de nouveaux envois.
    `select coalesce(sum(taille), 0) as total from public.messages_pieces_jointes
      where id_proprietaire = $1 and id_envoi is null and cree_le >= now() - interval '${HEURES_PJ_BROUILLON} hours'`,
    [u.id],
  );
  if (Number(attente[0].total) + taille > MAX_EN_ATTENTE) {
    return { ok: false, erreur: "Trop de pièces jointes en attente : envoyez vos messages en cours ou réessayez plus tard." };
  }
  const { rows } = await db().query<{ id: string }>(
    `insert into public.messages_pieces_jointes (id_proprietaire, nom, type_mime, taille) values ($1, $2, $3, $4) returning id`,
    [u.id, nettoyerNom(nom), nettoyerType(type), taille],
  );
  return { ok: true, id: Number(rows[0].id) };
}

/** Ajoute le morceau suivant (dans l'ordre) d'une pièce jointe de brouillon de l'utilisateur. */
export async function ajouterMorceauPieceJointe(f: FormData): Promise<Resultat> {
  const u = await exigerUtilisateur();
  const id = idPositif(f.get("id"));
  const rang = Number(f.get("rang"));
  const morceau = f.get("morceau");
  if (!id || !Number.isSafeInteger(rang) || rang < 0 || !(morceau instanceof Blob)) return { ok: false, erreur: "Envoi du fichier invalide." };
  if (morceau.size === 0 || morceau.size > TAILLE_MORCEAU) return { ok: false, erreur: "Morceau de fichier invalide." };
  const contenu = Buffer.from(await morceau.arrayBuffer());
  const { rowCount } = await db().query(
    `insert into public.messages_pj_morceaux (id_piece, rang, contenu)
     select p.id, $2::int, $3::bytea
       from public.messages_pieces_jointes p
      where p.id = $1::bigint and p.id_proprietaire = $4::int and p.id_envoi is null
        and $2::int = (select count(*) from public.messages_pj_morceaux k where k.id_piece = p.id)
        and (select coalesce(sum(octet_length(k.contenu)), 0) from public.messages_pj_morceaux k where k.id_piece = p.id) + $5::int <= p.taille
     on conflict do nothing`,
    [id, rang, contenu, u.id, contenu.length],
  );
  return rowCount ? { ok: true } : { ok: false, erreur: "Le fichier n'a pas pu être joint. Réessayez." };
}

/** Retire une pièce jointe d'un brouillon (jamais d'un message déjà envoyé). */
export async function retirerPieceJointe(id: number): Promise<void> {
  const u = await exigerUtilisateur();
  const n = idPositif(id);
  if (!n) return;
  await db().query("delete from public.messages_pieces_jointes where id = $1 and id_proprietaire = $2 and id_envoi is null", [n, u.id]);
}

/**
 * Lit un morceau de pièce jointe (aperçu ou téléchargement), pour l'expéditeur du message,
 * l'un de ses destinataires (réception ou corbeille de moins de 30 jours), ou le propriétaire d'un brouillon.
 */
export async function lireMorceauPieceJointe(id: number, rang: number): Promise<Resultat<{ base64: string }>> {
  const u = await exigerUtilisateur();
  const n = idPositif(id);
  if (!n || !Number.isSafeInteger(rang) || rang < 0) return { ok: false, erreur: "Pièce jointe introuvable." };
  const { rows } = await db().query<{ contenu: Buffer }>(
    `select k.contenu
       from public.messages_pj_morceaux k
       join public.messages_pieces_jointes p on p.id = k.id_piece
      where k.id_piece = $1 and k.rang = $2
        and ((p.id_envoi is null and p.id_proprietaire = $3)
          or exists (select 1 from public.messages_envois m where m.id = p.id_envoi and m.id_expediteur = $3)
          or exists (select 1 from public.alertes a
                      where a.id_envoi = p.id_envoi and a.id_destinataire = $3
                        and (a.deleted_at is null or a.deleted_at > now() - interval '${JOURS_CORBEILLE} days')))`,
    [n, rang, u.id],
  );
  return rows[0] ? { ok: true, base64: rows[0].contenu.toString("base64") } : { ok: false, erreur: "Pièce jointe introuvable ou inaccessible." };
}
