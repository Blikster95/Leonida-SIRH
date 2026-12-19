import "server-only";
import { jwtVerify, SignJWT } from "jose";

export const COOKIE = "leonida_session";
/** Déconnexion après 30 min sans activité de l'utilisateur. */
export const INACTIVITE_S = 30 * 60;
/** Durée maximale d'une session, même active. */
export const DUREE_S = 8 * 60 * 60;
/** Le cookie survit au jeton, qui ne vaut alors plus rien : au retour, l'expiration peut être expliquée et journalisée. */
const DUREE_COOKIE_S = 7 * 24 * 60 * 60;

export const optionsCookie = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: DUREE_COOKIE_S,
});

/** `session` : identifiant unique de la connexion ; `debut` et `activite` : secondes depuis 1970. */
export type Jeton = { id: number; version: number; session: string; debut: number; activite: number };
export type EtatJeton = "VALIDE" | "INACTIF" | "EXPIRE";

export const maintenantS = () => Math.floor(Date.now() / 1000);

function cle(): Uint8Array {
  const secret = process.env.SESSION_SECRET ?? "";
  if (secret.length < 32) throw new Error("SESSION_SECRET absent ou trop court (32 caractères minimum)");
  return new TextEncoder().encode(secret);
}

/** Le jeton ne contient ni rôle ni donnée RH : le rôle est relu en base à chaque requête. */
export const signer = (j: Jeton) =>
  new SignJWT({ v: j.version, sid: j.session, act: j.activite })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(j.id))
    .setIssuer("leonida-sirh")
    .setIssuedAt(j.debut)
    .setExpirationTime(j.debut + DUREE_S)
    .sign(cle());

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Secondes restantes avant expiration, par inactivité ou par durée maximale. */
export const resteS = (j: Jeton) => Math.min(j.activite + INACTIVITE_S, j.debut + DUREE_S) - maintenantS();

/** Jeton authentique (signature vérifiée) et son état ; null s'il est absent, falsifié ou incomplet. */
export async function lireJeton(brut: string | undefined): Promise<{ jeton: Jeton; etat: EtatJeton } | null> {
  if (!brut) return null;
  const secret = cle();
  try {
    const { payload } = await jwtVerify(brut, secret, {
      algorithms: ["HS256"],
      issuer: "leonida-sirh",
      requiredClaims: ["sub", "exp", "iat"],
      // Dates contrôlées ci-dessous, pour distinguer inactivité et durée maximale.
      currentDate: new Date(0),
    });
    const { v, sid, act, iat, exp } = payload;
    const id = Number(payload.sub);
    if (!Number.isSafeInteger(id) || typeof v !== "number" || typeof act !== "number" || !iat || !exp) return null;
    if (typeof sid !== "string" || !UUID.test(sid)) return null;
    const fin = Math.min(exp, iat + DUREE_S);
    const t = maintenantS();
    const etat = t < Math.min(fin, act + INACTIVITE_S) ? "VALIDE" : act + INACTIVITE_S <= fin ? "INACTIF" : "EXPIRE";
    return { jeton: { id, version: v, session: sid, debut: iat, activite: act }, etat };
  } catch {
    return null;
  }
}

export async function verifier(brut: string | undefined): Promise<Jeton | null> {
  const lu = await lireJeton(brut);
  return lu?.etat === "VALIDE" ? lu.jeton : null;
}
