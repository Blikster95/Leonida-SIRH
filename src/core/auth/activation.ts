import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { PoolClient } from "pg";
import { db, enTransaction } from "@/core/db";
import { logSecurityEvent } from "@/core/securite";
import { hacher } from "./connexion";
import { debutEmploi, EN_POSTE, journaliserAction, PRESENT, type Role, type Utilisateur } from "./session";

/*
 * Premier accès d'un salarié : lien à usage unique, remis par le service RH, avec lequel il choisit son mot de passe (migration 0061).
 * Le jeton n'existe que dans le lien : la base n'en garde que l'empreinte, il ne peut donc pas être réaffiché. Il suit un « # » dans
 * l'adresse (`/activation#<jeton>`), que le navigateur n'envoie ni au serveur, ni à un autre site.
 */

/** Refus à montrer tel quel au service RH ; levé dans la transaction de l'appelant, qu'il annule. */
export class RefusActivation extends Error {}

const empreinte = (jeton: string) => createHash("sha256").update(jeton).digest("hex");

/** 7 jours à partir de l'embauche (ou du retour), ou de la création du lien (`creation`) si elle est plus tardive. */
const expiration = (creation: string) =>
  `((greatest(${debutEmploi("c")}::timestamp, ${creation} at time zone 'Europe/Paris') + interval '7 days') at time zone 'Europe/Paris')`;
/** Dernier jour où le lien fonctionne. */
const JUSQU_AU = "((expire_le - interval '1 second') at time zone 'Europe/Paris')::date::text";

/**
 * Décision D6 : le lien donne le mot de passe, donc l'accès. Un RH ne peut pas en obtenir un pour un Manager ou un RH_ADMIN, sinon il
 * pourrait ouvrir lui-même un compte plus puissant que le sien.
 */
const peutActiver = (auteur: Pick<Utilisateur, "role" | "code_service">, profil: Role) =>
  auteur.role === "RH_ADMIN" || (auteur.code_service === "RH" && profil === "COLLABORATEUR");

/** Crée le lien d'un salarié sans compte ; le précédent, s'il existe, ne fonctionne plus. */
export async function creerLien(client: PoolClient, auteur: Utilisateur, id: number): Promise<{ jeton: string; jusquAu: string }> {
  // Fiche verrouillée en premier, comme dans `activer` : une création et une activation simultanées passent l'une après l'autre.
  const { rows } = await client.query<{ profil: Role; present: boolean; compte: boolean }>(
    `select c.profil_acces as profil, ${PRESENT} as present,
            exists (select 1 from public.comptes_acces a where a.id_collaborateur = c.id_collaborateur) as compte
       from public.collaborateurs c where c.id_collaborateur = $1 for update`,
    [id],
  );
  const c = rows[0];
  if (!c) throw new RefusActivation("Salarié introuvable : rechargez la page.");
  if (!peutActiver(auteur, c.profil)) throw new RefusActivation("Seul un administrateur RH peut créer le lien d'activation d'un Manager ou d'un Administrateur RH.");
  if (!c.present) throw new RefusActivation("Ce salarié est sorti : aucun lien ne peut être créé.");
  if (c.compte) throw new RefusActivation("Ce salarié a déjà un compte de connexion.");
  await client.query("update public.comptes_activations set annule_le = now() where id_collaborateur = $1 and utilise_le is null and annule_le is null", [id]);
  const jeton = randomBytes(32).toString("base64url");
  const { rows: cree } = await client.query<{ jusquAu: string }>(
    `insert into public.comptes_activations (id_collaborateur, empreinte, expire_le, cree_par)
     select c.id_collaborateur, $2, ${expiration("now()")}, $3 from public.collaborateurs c where c.id_collaborateur = $1
     returning ${JUSQU_AU} as "jusquAu"`,
    [id, empreinte(jeton), auteur.id],
  );
  const { jusquAu } = cree[0];
  await journaliserAction({ action: "ACTIVATION_LINK_CREATED", ressource: { type: "compte", id }, metadata: { profil: c.profil, valable_jusqu_au: jusquAu } }, client);
  return { jeton, jusquAu };
}

/** Annule le lien en cours ; faux s'il n'y en a pas (déjà utilisé, remplacé ou annulé). */
export async function annulerLien(client: PoolClient, auteur: Utilisateur, id: number): Promise<boolean> {
  const { rows } = await client.query<{ profil: Role }>("select profil_acces as profil from public.collaborateurs where id_collaborateur = $1 for update", [id]);
  if (!rows[0]) return false;
  if (!peutActiver(auteur, rows[0].profil)) throw new RefusActivation("Seul un administrateur RH peut annuler ce lien.");
  const { rowCount } = await client.query(
    "update public.comptes_activations set annule_le = now() where id_collaborateur = $1 and utilise_le is null and annule_le is null",
    [id],
  );
  if (!rowCount) return false;
  await journaliserAction({ action: "ACTIVATION_LINK_REVOKED", ressource: { type: "compte", id } }, client);
  return true;
}

/** Arrivée déplacée : le lien déjà remis reste valable 7 jours à partir de la nouvelle date. */
export async function recalerLien(client: PoolClient, id: number) {
  await client.query(
    `update public.comptes_activations a set expire_le = ${expiration("a.cree_le")}
       from public.collaborateurs c where c.id_collaborateur = a.id_collaborateur and c.id_collaborateur = $1 and a.utilise_le is null and a.annule_le is null`,
    [id],
  );
}

/** `lien` : dernier jour de validité du lien en cours, null s'il n'y en a pas. */
export type Activation = { compte: boolean; lien: { jusquAu: string; expire: boolean } | null };

/** Comptes et liens en cours de plusieurs salariés. L'appelant vérifie les droits. */
export async function lireActivations(ids: number[]): Promise<Map<number, Activation>> {
  const { rows } = await db().query<Activation & { id: number }>(
    `select x.id, exists (select 1 from public.comptes_acces a where a.id_collaborateur = x.id) as compte,
            (select json_build_object('jusquAu', ${JUSQU_AU}, 'expire', expire_le <= now()) from public.comptes_activations
              where id_collaborateur = x.id and utilise_le is null and annule_le is null) as lien
       from unnest($1::int[]) as x (id)`,
    [ids],
  );
  return new Map(rows.map(({ id, ...a }) => [id, a]));
}

export type EtatLien =
  | { etat: "INVALIDE" | "UTILISE" | "REMPLACE" | "EXPIRE" }
  | { etat: "TROP_TOT"; le: string }
  | { etat: "OK"; prenom: string; identifiant: string };

const JETON = /^[A-Za-z0-9_-]{43}$/;

/** État d'un lien. Le jeton (256 bits) ne se devine pas : seule la personne qui l'a reçu voit ces réponses. */
export async function examinerLien(jeton: string, client?: PoolClient): Promise<EtatLien> {
  if (!JETON.test(jeton)) return { etat: "INVALIDE" };
  const { rows } = await (client ?? db()).query<{
    utilise: boolean; annule: boolean; expire: boolean; compte: boolean; autorise: boolean; present: boolean; arrive: boolean; le: string; prenom: string; email: string;
  }>(
    `select a.utilise_le is not null as utilise, a.annule_le is not null as annule, a.expire_le <= now() as expire,
            exists (select 1 from public.comptes_acces x where x.id_collaborateur = c.id_collaborateur) as compte,
            -- Profil élevé depuis la création du lien par un RH : le lien ne vaut plus (décision D6).
            (c.profil_acces = 'COLLABORATEUR' or coalesce(r.profil_acces = 'RH_ADMIN', false)) as autorise,
            ${PRESENT} as present, ${EN_POSTE} as arrive, ${debutEmploi("c")}::text as le, c.prenom, lower(c.email) as email
       from public.comptes_activations a join public.collaborateurs c using (id_collaborateur)
       left join public.collaborateurs r on r.id_collaborateur = a.cree_par
      where a.empreinte = $1`,
    [empreinte(jeton)],
  );
  const l = rows[0];
  if (!l) return { etat: "INVALIDE" };
  if (l.utilise || l.compte) return { etat: "UTILISE" };
  if (l.annule) return { etat: "REMPLACE" };
  if (l.expire) return { etat: "EXPIRE" };
  if (!l.present || !l.autorise) return { etat: "INVALIDE" };
  if (!l.arrive) return { etat: "TROP_TOT", le: l.le };
  return { etat: "OK", prenom: l.prenom, identifiant: l.email };
}

/** Crée le compte avec le mot de passe choisi (déjà contrôlé par la politique) et consomme le lien, ensemble. */
export async function activer(jeton: string, motDePasse: string): Promise<EtatLien> {
  // Avant le hachage, volontairement coûteux : un lien refusé ne le déclenche pas.
  const avant = await examinerLien(jeton);
  if (avant.etat !== "OK") return avant;
  const hash = await hacher(motDePasse);
  return enTransaction(async (client) => {
    const { rows } = await client.query<{ id: number }>(
      `select c.id_collaborateur as id from public.collaborateurs c
        where c.id_collaborateur = (select id_collaborateur from public.comptes_activations where empreinte = $1) for update`,
      [empreinte(jeton)],
    );
    // Relu sous verrou : un double envoi trouve le lien déjà utilisé.
    const etat = await examinerLien(jeton, client);
    if (etat.etat !== "OK") return etat;
    const { id } = rows[0];
    await client.query("insert into public.comptes_acces (id_collaborateur, code_hash) values ($1, $2)", [id, hash]);
    await client.query("update public.comptes_activations set utilise_le = now() where empreinte = $1", [empreinte(jeton)]);
    await logSecurityEvent({ action: "ACCOUNT_ACTIVATED", acteur: id, ressource: { type: "compte", id } }, client);
    return etat;
  });
}
