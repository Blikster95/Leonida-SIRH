import "server-only";
import { jwtVerify, SignJWT } from "jose";

export const COOKIE = "leonida_session";
export const DUREE_S = 8 * 60 * 60;

export type Jeton = { id: number; version: number };

function cle(): Uint8Array {
  const secret = process.env.SESSION_SECRET ?? "";
  if (secret.length < 32) throw new Error("SESSION_SECRET absent ou trop court (32 caractères minimum)");
  return new TextEncoder().encode(secret);
}

/** Le jeton ne contient ni rôle ni donnée RH : le rôle est relu en base à chaque requête. */
export const signer = ({ id, version }: Jeton) =>
  new SignJWT({ v: version })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(id))
    .setIssuer("leonida-sirh")
    .setIssuedAt()
    .setExpirationTime(`${DUREE_S}s`)
    .sign(cle());

export async function verifier(brut: string | undefined): Promise<Jeton | null> {
  if (!brut) return null;
  const secret = cle();
  try {
    const { payload } = await jwtVerify(brut, secret, {
      algorithms: ["HS256"],
      issuer: "leonida-sirh",
      requiredClaims: ["sub", "exp"],
    });
    const id = Number(payload.sub);
    return Number.isSafeInteger(id) && typeof payload.v === "number" ? { id, version: payload.v } : null;
  } catch {
    return null;
  }
}
