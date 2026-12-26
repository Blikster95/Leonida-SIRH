import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { db, enTransaction } from "@/core/db";
import { logSecurityEvent } from "@/core/securite";
import { verifierCode } from "./doubleAuth";
import type { Jeton } from "./jeton";
import { EN_POSTE, PRESENT, type Role } from "./session";

type Compte = Pick<Jeton, "id" | "version">;
const DOMAINE = "@leonida.fr";
/** Blocage d'un compte : échecs consécutifs tolérés, puis durée en minutes. */
export const ECHECS_MAX = 5;
export const BLOCAGE_MINUTES = 15;

/** « prenom.nom » ou adresse complète, sans casse : le domaine est complété ici, jamais par le navigateur. */
function normaliserIdentifiant(saisie: string) {
  const s = saisie.trim().toLowerCase();
  return s && !s.includes("@") ? s + DOMAINE : s;
}

// Même coût de calcul pour un compte inconnu : la durée ne révèle pas qui existe.
const LEURRE = `${Buffer.alloc(16).toString("base64")}:${Buffer.alloc(64).toString("base64")}`;

const deriver = (code: string, sel: Buffer) =>
  new Promise<Buffer>((ok, ko) => scrypt(code, sel, 64, (e, cle) => (e ? ko(e) : ok(cle))));

/** Même format que scripts/creer-comptes.mjs. */
async function hacher(code: string) {
  const sel = randomBytes(16);
  return `${sel.toString("base64")}:${(await deriver(code, sel)).toString("base64")}`;
}

async function codeValide(code: string, hash: string) {
  const [sel, attendu] = hash.split(":").map((p) => Buffer.from(p, "base64"));
  const derive = await deriver(code, sel);
  return attendu.length === derive.length && timingSafeEqual(derive, attendu);
}

/**
 * L'essai est décompté AVANT la vérification, en une seule requête : des envois
 * simultanés ne contournent pas la limite (5 échecs consécutifs, puis 15 minutes de blocage).
 */
async function controler(email: string, motDePasse: string) {
  const { rows } = await db().query<{ id: number; code_hash: string; version_session: number; verrouille: boolean; double_auth: boolean }>(
    `update public.comptes_acces a
        set echecs = case when a.bloque_jusqua is null then a.echecs + 1 else 1 end,
            bloque_jusqua = case when a.bloque_jusqua is null and a.echecs + 1 >= ${ECHECS_MAX}
                                 then now() + interval '${BLOCAGE_MINUTES} minutes' end
       from public.collaborateurs c
      where c.id_collaborateur = a.id_collaborateur
        and lower(c.email) = $1::text
        and (a.bloque_jusqua is null or a.bloque_jusqua <= now())
        and ${EN_POSTE}
      returning a.id_collaborateur as id, a.code_hash, a.version_session, a.bloque_jusqua is not null as verrouille,
                exists (select 1 from public.comptes_2fa f
                         where f.id_collaborateur = a.id_collaborateur and f.active_le is not null) as double_auth`,
    [email],
  );
  const compte = rows[0] ?? null;
  const ok = await codeValide(motDePasse, compte?.code_hash ?? LEURRE);
  return { compte, ok: ok && compte !== null };
}

/** Journalise un échec. L'identifiant saisi n'est jamais conservé : ce peut être un mot de passe tapé au mauvais endroit. */
async function journaliserEchec(email: string, motif: string, verrouille: boolean) {
  // Compte visé, y compris bloqué, sorti ou pas encore embauché ; même requête si l'adresse est inconnue.
  const { rows } = await db().query<{ id: number; bloque: boolean; arrive: boolean; present: boolean }>(
    `select c.id_collaborateur as id, coalesce(a.bloque_jusqua > now(), false) as bloque, ${PRESENT} as present,
            c.date_embauche <= (now() at time zone 'Europe/Paris')::date as arrive
       from public.collaborateurs c join public.comptes_acces a using (id_collaborateur) where lower(c.email) = $1::text`,
    [email],
  );
  const c = rows[0];
  const cause = !c ? "compte_inconnu" : !c.present ? "salarie_sorti" : !c.arrive ? "avant_embauche" : c.bloque && !verrouille ? "compte_bloque" : motif;
  const ressource = { type: "compte", id: c?.id };
  await logSecurityEvent({ action: "LOGIN_FAILED", acteur: null, ressource, metadata: { motif: cause } });
  if (verrouille) await logSecurityEvent({ action: "ACCOUNT_LOCKED", acteur: null, ressource, metadata: { echecs: ECHECS_MAX, minutes: BLOCAGE_MINUTES } });
}

/** null : refus, sans en donner la raison à l'appelant (anti-énumération) ; elle n'est que dans le journal d'audit. */
export async function authentifier(
  identifiant: string,
  motDePasse: string,
  code: string,
): Promise<{ compte: Compte } | { codeRequis: true } | null> {
  const email = normaliserIdentifiant(identifiant);
  const { compte, ok } = await controler(email, motDePasse);
  if (!compte || !ok) {
    await journaliserEchec(email, "mot_de_passe_incorrect", compte?.verrouille ?? false);
    return null;
  }
  if (compte.double_auth && !code) {
    // Mot de passe juste, code pas encore demandé : cet essai n'est pas un échec.
    await db().query(
      "update public.comptes_acces set echecs = greatest(echecs - 1, 0), bloque_jusqua = null where id_collaborateur = $1",
      [compte.id],
    );
    return { codeRequis: true };
  }
  if (compte.double_auth && !(await verifierCode(compte.id, code))) {
    await journaliserEchec(email, "code_2fa_incorrect", compte.verrouille);
    return null;
  }
  await db().query("update public.comptes_acces set echecs = 0, bloque_jusqua = null where id_collaborateur = $1", [compte.id]);
  await logSecurityEvent({
    action: "LOGIN_SUCCESS",
    acteur: compte.id,
    ressource: { type: "compte", id: compte.id },
    metadata: { double_auth: compte.double_auth },
  });
  return { compte: { id: compte.id, version: compte.version_session } };
}

/**
 * Redemande le mot de passe (et le code 2FA si `code` n'est pas null) d'un compte déjà connecté, avant une opération sensible.
 * Mêmes 5 essais que la connexion : un mot de passe juste avec un code faux compte aussi comme un échec.
 * `motif` : opération en cours, inscrite au journal en cas d'échec.
 */
export async function confirmerIdentite(id: number, motDePasse: string, code: string | null, motif = "gestion_2fa"): Promise<boolean> {
  const { rows } = await db().query<{ email: string }>("select lower(email) as email from public.collaborateurs where id_collaborateur = $1", [id]);
  if (!rows[0]) return false;
  const { compte, ok } = await controler(rows[0].email, motDePasse);
  if (!compte || !ok || (code !== null && !(await verifierCode(id, code)))) {
    await journaliserEchec(rows[0].email, motif, compte?.verrouille ?? false);
    return false;
  }
  await db().query("update public.comptes_acces set echecs = 0, bloque_jusqua = null where id_collaborateur = $1", [id]);
  return true;
}

/**
 * Remplace le mot de passe après contrôle de l'actuel (mêmes 5 essais que la connexion) et ferme toutes les sessions.
 * Renvoie le compte et sa nouvelle version, ou null si le mot de passe actuel est faux.
 */
export async function remplacerMotDePasse(id: number, actuel: string, nouveau: string): Promise<Compte | null> {
  const { rows } = await db().query<{ email: string }>(
    "select lower(email) as email from public.collaborateurs where id_collaborateur = $1",
    [id],
  );
  if (!rows[0]) return null;
  const { compte, ok } = await controler(rows[0].email, actuel);
  if (!compte || !ok) {
    await journaliserEchec(rows[0].email, "changement_mot_de_passe", compte?.verrouille ?? false);
    return null;
  }
  const hash = await hacher(nouveau);
  return enTransaction(async (client) => {
    const { rows: maj } = await client.query<{ version: number }>(
      `update public.comptes_acces set code_hash = $2, version_session = version_session + 1, echecs = 0, bloque_jusqua = null
        where id_collaborateur = $1 returning version_session as version`,
      [id, hash],
    );
    await logSecurityEvent({ action: "PASSWORD_CHANGED", acteur: id, ressource: { type: "compte", id } }, client);
    return { id, version: maj[0].version };
  });
}

// ATTENTION : connexion sans mot de passe, y compris en RH_ADMIN, pour quiconque atteint le site.
// Réservée au développement : toujours coupée en production (Vercel compris), même si DEMO_LOGIN vaut "true".
export const demoActive = () =>
  process.env.NODE_ENV !== "production" && process.env.DEMO_LOGIN === "true";

const COMPTES_DEMO: Record<Role, number> = { RH_ADMIN: 1012, MANAGER: 1043, COLLABORATEUR: 1044 };
export type CompteDemo = { id: number; email: string; prenom: string; nom: string; role: Role };

export async function listerComptesDemo(): Promise<CompteDemo[]> {
  if (!demoActive()) return [];
  const { rows } = await db().query<CompteDemo>(
    `select id_collaborateur as id, email, prenom, nom, profil_acces as role
       from public.collaborateurs where id_collaborateur = any($1::int[])
      order by array_position($1::int[], id_collaborateur)`,
    [Object.values(COMPTES_DEMO)],
  );
  return rows;
}

export async function authentifierDemo(role: string): Promise<Compte | null> {
  if (!demoActive() || !Object.hasOwn(COMPTES_DEMO, role)) return null;
  const { rows } = await db().query<Compte>(
    `select a.id_collaborateur as id, a.version_session as version
       from public.comptes_acces a join public.collaborateurs c using (id_collaborateur)
      where a.id_collaborateur = $1 and c.profil_acces = $2 and ${EN_POSTE}`,
    [COMPTES_DEMO[role as Role], role],
  );
  return rows[0] ?? null;
}
