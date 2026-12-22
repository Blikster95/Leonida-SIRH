import "server-only";
import { db, enTransaction } from "@/core/db";
import { DATE_ISO } from "@/core/outils";
import { ACTIONS_SECURITE, type ActionSecurite, type Metadonnees, type Severite } from "./types";

/** Valeur de filtre regroupant les trois actions du mode proxy. */
export const FILTRE_PROXY = "PROXY";

/** Filtres bruts, tels que reçus de l'URL ou d'un formulaire : contrôlés ici, une valeur invalide est ignorée. */
export type FiltresJournal = { action?: string; utilisateur?: string; du?: string; au?: string };

export type LigneJournal = {
  id: string;
  date: Date;
  acteur: number | null;
  effectif: number | null;
  action: ActionSecurite;
  typeRessource: string | null;
  idRessource: string | null;
  metadata: Metadonnees;
  ip: string | null;
  agent: string | null;
  severite: Severite;
};

const dateValide = (s?: string) => {
  if (!s || !DATE_ISO.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s) ? s : null;
};

const actions = (filtre?: string) =>
  filtre === FILTRE_PROXY ? ACTIONS_SECURITE.filter((a) => a.startsWith("PROXY_")) : ACTIONS_SECURITE.filter((a) => a === filtre);

/** Matricules correspondant à la saisie (matricule exact, sinon nom, prénom ou e-mail) ; null si aucun filtre. */
async function matricules(saisie?: string): Promise<number[] | null> {
  const s = (saisie ?? "").trim().slice(0, 100);
  if (!s) return null;
  // Un matricule purgé de la table centrale reste cherchable dans le journal.
  if (/^\d{1,9}$/.test(s)) return [Number(s)];
  const mots = s.split(/\s+/).map((m) => `%${m.replace(/[\\%_]/g, "\\$&")}%`);
  const { rows } = await db().query<{ id: number }>(
    `select id_collaborateur as id from public.collaborateurs
      where concat_ws(' ', prenom, nom, email) ilike all ($1::text[])`,
    [mots],
  );
  return rows.map((r) => r.id);
}

/**
 * Lit le journal d'audit, du plus récent au plus ancien, sous le rôle SQL `securite_lecteur` : la base revérifie
 * elle-même que `idLecteur` est un RH_ADMIN présent et ne renvoie rien sinon (migration 0044).
 * `idLecteur` est le VRAI compte connecté (`sessionCourante().reel.id`), jamais le compte simulé ni une valeur reçue.
 * Le filtre « utilisateur » retient l'auteur d'un événement et le compte visé (un échec de connexion n'a pas d'auteur).
 */
export async function lireJournal(idLecteur: number, filtres: FiltresJournal, limite: number, page = 1) {
  const ids = await matricules(filtres.utilisateur);
  const ou = `where (cardinality($1::text[]) = 0 or action = any($1::text[]))
      and ($2::int[] is null or actor_user_id = any($2::int[]) or (resource_type = 'compte' and resource_id = any($2::int[]::text[])))
      and ($3::date is null or created_at >= $3::date::timestamp at time zone 'Europe/Paris')
      and ($4::date is null or created_at < ($4::date + 1)::timestamp at time zone 'Europe/Paris')`;
  const valeurs = [actions(filtres.action), ids, dateValide(filtres.du), dateValide(filtres.au)];

  return enTransaction(async (client) => {
    await client.query("select set_config('app.id_collaborateur', $1, true)", [String(idLecteur)]);
    await client.query("set local role securite_lecteur");
    const { rows: compte } = await client.query<{ n: number }>(`select count(*)::int as n from public.security_audit_logs ${ou}`, valeurs);
    const total = compte[0].n;
    const pages = Math.max(1, Math.ceil(total / limite));
    const courante = Math.min(pages, Math.max(1, page));
    const { rows: lignes } = await client.query<LigneJournal>(
      `select id::text, created_at as date, actor_user_id as acteur, effective_user_id as effectif, action,
              resource_type as "typeRessource", resource_id as "idRessource", metadata, host(ip_address) as ip,
              user_agent as agent, severity as severite
         from public.security_audit_logs ${ou}
        order by created_at desc, id desc limit $5 offset $6`,
      [...valeurs, limite, (courante - 1) * limite],
    );
    return { lignes, total, page: courante, pages };
  });
}
