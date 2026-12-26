import "server-only";
import { randomUUID } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { PoolClient } from "pg";
import { db, enTransaction } from "@/core/db";
import { logSecurityEvent, type EvenementSecurite } from "@/core/securite";
import { COOKIE, maintenantS, optionsCookie, signer, verifier, type Jeton } from "./jeton";

/**
 * Condition SQL (alias c) : salarié pas encore sorti. Le jour de sortie est le dernier jour
 * d'accès, heure de Paris. L'accès, lui, dépend de `EN_POSTE` (connexion ET chaque requête d'une session ouverte).
 */
export const PRESENT =
  "(c.date_fin_contrat is null or c.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)";

const JOUR = "(now() at time zone 'Europe/Paris')::date";

/**
 * Condition SQL : pas entre deux contrats. Un ancien salarié dont le retour est enregistré d'avance n'est de nouveau en poste que le
 * premier jour de sa nouvelle période. Sans période, ou si toutes sont à venir, les dates de la fiche centrale font foi.
 */
const horsCoupure = (alias: string) =>
  `coalesce((select bool_or(pc.date_debut <= ${JOUR} and coalesce(pc.date_fin, ${JOUR}) >= ${JOUR})
                    or bool_and(pc.date_debut <= ${JOUR}) or bool_and(pc.date_debut > ${JOUR})
               from public.adp_periodes_contrat pc where pc.id_collaborateur = ${alias}.id_collaborateur), true)`;

/** Date SQL : premier jour de l'emploi le plus récent, même à venir (contrats enchaînés sans coupure) ; à défaut, la date d'embauche. */
export const debutEmploi = (alias: string) =>
  `coalesce((select max(pc.date_debut) from public.adp_periodes_contrat pc
               where pc.id_collaborateur = ${alias}.id_collaborateur
                 and not exists (select 1 from public.adp_periodes_contrat pp
                                  where pp.id_collaborateur = pc.id_collaborateur and (pp.date_debut, pp.id) < (pc.date_debut, pc.id)
                                    and coalesce(pp.date_fin, 'infinity'::date) >= pc.date_debut - 1)), ${alias}.date_embauche)`;

/**
 * Condition SQL : salarié en poste, c'est-à-dire embauche atteinte (le jour même compris, heure de Paris), pas encore sorti et pas
 * entre deux contrats.
 * À utiliser pour l'accès, les effectifs et les listes de personnes. `PRESENT` seul reste vrai pour un futur salarié : ne le
 * garder que pour distinguer un salarié sorti, ou pour préparer un dossier avant l'arrivée.
 */
export const enPoste = (alias: string) =>
  `(${alias}.date_embauche <= ${JOUR} and ${PRESENT.replaceAll("c.", `${alias}.`)} and ${horsCoupure(alias)})`;
/** `enPoste` sur l'alias c. */
export const EN_POSTE = enPoste("c");

export type Role = "RH_ADMIN" | "MANAGER" | "COLLABORATEUR";
export type Utilisateur = { id: number; nom: string; prenom: string; code_service: string; role: Role };
/** `reel` : compte connecté ; `effectif` : compte simulé en mode proxy, sinon le même. */
export type Session = { jeton: Jeton; reel: Utilisateur; effectif: Utilisateur; simulation: boolean };

const CHAMPS = `json_build_object('id', c.id_collaborateur, 'nom', c.nom, 'prenom', c.prenom,
                                  'code_service', c.code_service, 'role', c.profil_acces)`;

/**
 * Session relue en base à chaque requête : identité, rôle et simulation en cours (jamais fournis par le navigateur).
 * Une simulation ne vaut que pour la session qui l'a ouverte, tant que le vrai compte est RH_ADMIN et la cible présente.
 */
export const sessionCourante = cache(async (): Promise<Session | null> => {
  const jeton = await verifier((await cookies()).get(COOKIE)?.value);
  if (!jeton) return null;
  const { rows } = await db().query<{ reel: Utilisateur; simule: Utilisateur | null }>(
    `select ${CHAMPS} as reel,
            (select ${CHAMPS} from public.collaborateurs c where c.id_collaborateur = s.id_cible and ${EN_POSTE}) as simule
       from public.comptes_acces a
       join public.collaborateurs c using (id_collaborateur)
       left join public.securite_simulations s on s.id_session = $3 and s.id_acteur = c.id_collaborateur
             and s.fin_le is null and c.profil_acces = 'RH_ADMIN'
      where c.id_collaborateur = $1 and a.version_session = $2 and ${EN_POSTE}`,
    [jeton.id, jeton.version, jeton.session],
  );
  const r = rows[0];
  return r ? { jeton, reel: r.reel, effectif: r.simule ?? r.reel, simulation: r.simule !== null } : null;
});

/** Inscrit un événement au journal au nom du vrai compte connecté, avec le compte simulé s'il y en a un. */
export async function journaliserAction(e: Omit<EvenementSecurite, "acteur" | "utilisateurEffectif">, client?: PoolClient) {
  const s = await sessionCourante();
  return logSecurityEvent({ ...e, acteur: s?.reel.id ?? null, utilisateurEffectif: s?.effectif.id }, client);
}

/** Requêtes déjà tracées : plusieurs lectures de l'identité pendant une même action ne laissent qu'une ligne. */
const tracees = new WeakSet<object>();

/** Mode proxy : toute action envoyée au serveur (Server Action ou formulaire) laisse une trace, sinon elle est refusée. */
async function tracerActionSimulee() {
  const h = await headers();
  const action = h.get("next-action");
  const formulaire = /^(multipart\/form-data|application\/x-www-form-urlencoded)/i.test(h.get("content-type") ?? "");
  if ((!action && !formulaire) || tracees.has(h)) return;
  tracees.add(h);
  const origine = h.get("referer");
  const page = origine && URL.canParse(origine) ? new URL(origine).pathname.slice(0, 100) : undefined;
  if (!(await journaliserAction({ action: "PROXY_ACTION", ressource: { type: "page", id: page }, metadata: { action } }))) {
    tracees.delete(h);
    throw new Error("Mode proxy : action refusée, le journal d'audit est indisponible");
  }
}

/** Identité et rôle effectifs : ceux du compte simulé en mode proxy. */
export const utilisateurCourant = cache(async (): Promise<Utilisateur | null> => {
  const s = await sessionCourante();
  if (s?.simulation) await tracerActionSimulee();
  return s?.effectif ?? null;
});

export async function exigerUtilisateur(): Promise<Utilisateur> {
  return (await utilisateurCourant()) ?? redirect("/");
}

/** Page d'arrivée après connexion, commune à tous les profils. */
export const ACCUEIL = "/accueil";

export async function ouvrirSession({ id, version }: Pick<Jeton, "id" | "version">) {
  const t = maintenantS();
  (await cookies()).set(COOKIE, await signer({ id, version, session: randomUUID(), debut: t, activite: t }), optionsCookie());
}

/** Termine les simulations en cours d'un RH_ADMIN (d'une session, ou toutes) et les journalise, dans la même transaction. */
export async function cloreSimulations(client: PoolClient, acteur: number, session: string | null, motif: string) {
  const { rows } = await client.query<{ id: string; cible: number }>(
    `update public.securite_simulations set fin_le = now()
      where id_acteur = $1 and ($2::uuid is null or id_session = $2::uuid) and fin_le is null
      returning id, id_cible as cible`,
    [acteur, session],
  );
  for (const { id, cible } of rows) {
    await logSecurityEvent(
      { action: "PROXY_STOP", acteur, utilisateurEffectif: cible, ressource: { type: "compte", id: cible }, metadata: { motif, simulation: id } },
      client,
    );
  }
}

/** Supprime le cookie et invalide tous les jetons déjà émis pour le compte réellement connecté. */
export async function fermerSession() {
  const s = await sessionCourante();
  if (s) {
    await enTransaction(async (client) => {
      await client.query("update public.comptes_acces set version_session = version_session + 1 where id_collaborateur = $1", [s.reel.id]);
      await cloreSimulations(client, s.reel.id, null, "deconnexion");
    });
  }
  (await cookies()).delete(COOKIE);
}
