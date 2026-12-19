import "server-only";
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import type { PoolClient } from "pg";
import { db, enTransaction } from "@/core/db";
import { logSecurityEvent } from "@/core/securite";

/**
 * Double authentification par code à usage unique (TOTP, RFC 6238 : SHA-1, 6 chiffres, 30 s), facultative et réservée
 * aux RH_ADMIN. La connexion exige le code dès que `comptes_2fa.active_le` est rempli. Écran : Paramétrage > Cybersécurité
 * (`preparerDoubleAuth`, puis `activerDoubleAuth` avec un premier code).
 * Changer SESSION_SECRET rend les secrets illisibles : les comptes concernés devront réactiver leur 2FA.
 */
const PERIODE_S = 30;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function cle() {
  const secret = process.env.SESSION_SECRET ?? "";
  if (secret.length < 32) throw new Error("SESSION_SECRET absent ou trop court (32 caractères minimum)");
  return Buffer.from(hkdfSync("sha256", secret, "leonida-sirh", "2fa-secret", 32));
}

function chiffrer(secret: Buffer) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cle(), iv);
  const corps = Buffer.concat([c.update(secret), c.final()]);
  return [iv, c.getAuthTag(), corps].map((b) => b.toString("base64")).join(":");
}

function dechiffrer(texte: string) {
  const [iv, tag, corps] = texte.split(":").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", cle(), iv, { authTagLength: 16 });
  d.setAuthTag(tag);
  return Buffer.concat([d.update(corps), d.final()]);
}

function base32(b: Buffer) {
  const bits = Array.from(b, (o) => o.toString(2).padStart(8, "0")).join("");
  return (bits.match(/.{1,5}/g) ?? []).map((m) => ALPHABET[parseInt(m.padEnd(5, "0"), 2)]).join("");
}

function codePour(secret: Buffer, pas: number) {
  const compteur = Buffer.alloc(8);
  compteur.writeBigUInt64BE(BigInt(pas));
  const h = createHmac("sha1", secret).update(compteur).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** Période correspondant au code, à une période près (décalage d'horloge) ; null si le code est faux. */
function pasDuCode(secret: Buffer, code: string) {
  if (!/^\d{6}$/.test(code)) return null;
  const pas = Math.floor(Date.now() / 1000 / PERIODE_S);
  return [pas, pas - 1, pas + 1].find((p) => timingSafeEqual(Buffer.from(codePour(secret, p)), Buffer.from(code))) ?? null;
}

async function consommer(id: number, code: string, activation: boolean, client: Pick<PoolClient, "query"> = db()) {
  const { rows } = await client.query<{ secret_chiffre: string }>(
    "select secret_chiffre from public.comptes_2fa where id_collaborateur = $1 and (active_le is null) = $2",
    [id, activation],
  );
  const pas = rows[0] && pasDuCode(dechiffrer(rows[0].secret_chiffre), code);
  if (!pas) return false;
  // Une seule requête : deux envois simultanés du même code n'en valident qu'un.
  const { rowCount } = await client.query(
    `update public.comptes_2fa set dernier_pas = $2, active_le = coalesce(active_le, now())
      where id_collaborateur = $1 and dernier_pas < $2`,
    [id, pas],
  );
  return rowCount === 1;
}

/** Vérifie et consomme le code d'un compte dont la double authentification est active. */
export const verifierCode = (id: number, code: string) => consommer(id, code, false);

/** Nouveau secret, encore inactif. Renvoie l'URI à présenter en QR code ; null si le compte n'est pas RH_ADMIN ou l'a déjà activée. */
export async function preparerDoubleAuth(id: number): Promise<string | null> {
  const secret = randomBytes(20);
  const { rows } = await db().query<{ email: string }>(
    `insert into public.comptes_2fa as f (id_collaborateur, secret_chiffre)
     select a.id_collaborateur, $2 from public.comptes_acces a join public.collaborateurs c using (id_collaborateur)
      where a.id_collaborateur = $1 and c.profil_acces = 'RH_ADMIN'
     on conflict (id_collaborateur) do update set secret_chiffre = excluded.secret_chiffre, dernier_pas = 0
      where f.active_le is null
     returning (select email from public.collaborateurs where id_collaborateur = $1) as email`,
    [id, chiffrer(secret)],
  );
  if (!rows[0]) return null;
  return `otpauth://totp/${encodeURIComponent(`Leonida SIRH:${rows[0].email}`)}?secret=${base32(secret)}&issuer=Leonida%20SIRH`;
}

/** Active la double authentification si le premier code est juste. Activation et trace dans la même transaction. */
export const activerDoubleAuth = (id: number, code: string) =>
  enTransaction(async (client) => {
    if (!(await consommer(id, code, true, client))) return false;
    await logSecurityEvent({ action: "TWO_FACTOR_ENABLED", acteur: id, ressource: { type: "compte", id } }, client);
    return true;
  });

/** Supprime le secret et désactive la double authentification. L'appelant a déjà vérifié le mot de passe et un code. */
export const desactiverDoubleAuth = (id: number) =>
  enTransaction(async (client) => {
    const { rowCount } = await client.query("delete from public.comptes_2fa where id_collaborateur = $1 and active_le is not null", [id]);
    if (rowCount) await logSecurityEvent({ action: "TWO_FACTOR_DISABLED", acteur: id, ressource: { type: "compte", id } }, client);
  });

/** Date d'activation, ou null si la double authentification n'est pas active. */
export async function dateActivationDoubleAuth(id: number): Promise<Date | null> {
  const { rows } = await db().query<{ active_le: Date | null }>("select active_le from public.comptes_2fa where id_collaborateur = $1", [id]);
  return rows[0]?.active_le ?? null;
}
