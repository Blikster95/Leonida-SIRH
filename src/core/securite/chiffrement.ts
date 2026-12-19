import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Chiffrement au repos des données sensibles (NIR, IBAN), en AES-256-GCM.
 * Format stocké : `enc:v1:<iv>:<tag>:<texte chiffré>`, en base64url (contrôlé aussi en base, migration 0046).
 * Perdre ou changer ENCRYPTION_KEY rend les valeurs déjà chiffrées définitivement illisibles.
 */
const PREFIXE = "enc:v1:";

function cle(): Buffer {
  const brute = process.env.ENCRYPTION_KEY?.trim() ?? "";
  const octets = Buffer.from(brute, "base64");
  if (octets.length !== 32) throw new Error("ENCRYPTION_KEY absente ou invalide (32 octets en base64 attendus, voir .env.example)");
  return octets;
}

/** La clé est présente et valide sur ce serveur (état affiché aux RH_ADMIN, jamais la clé). */
export function chiffrementConfigure(): boolean {
  try {
    return cle().length === 32;
  } catch {
    return false;
  }
}

/** Chiffre une valeur, avec un IV aléatoire : deux chiffrements de la même valeur diffèrent. */
export function encryptSensitive(value: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cle(), iv);
  const corps = Buffer.concat([c.update(value, "utf8"), c.final()]);
  return PREFIXE + [iv, c.getAuthTag(), corps].map((b) => b.toString("base64url")).join(":");
}

/**
 * Déchiffre une valeur stockée. Une valeur antérieure au chiffrement (sans préfixe) est renvoyée telle quelle.
 * Lève une erreur si la valeur a été altérée ou si la clé n'est pas la bonne.
 */
export function decryptSensitive(payload: string): string {
  if (!payload.startsWith(PREFIXE)) return payload;
  const [iv, tag, corps] = payload.slice(PREFIXE.length).split(":").map((p) => Buffer.from(p, "base64url"));
  if (!iv || !tag || !corps) throw new Error("Donnée chiffrée illisible");
  const d = createDecipheriv("aes-256-gcm", cle(), iv, { authTagLength: 16 });
  d.setAuthTag(tag);
  return Buffer.concat([d.update(corps), d.final()]).toString("utf8");
}
