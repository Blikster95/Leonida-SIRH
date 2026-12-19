/**
 * Socle de sécurité (côté serveur) :
 *   import { logSecurityEvent } from "@/core/securite";
 *   await logSecurityEvent({ action: "LOGIN_SUCCESS", acteur: u.id, ressource: { type: "compte", id: u.id } });
 * Un composant client importe les constantes depuis "@/core/securite/types".
 */
export { logSecurityEvent, type EvenementSecurite } from "./journal";
export { decryptSensitive, encryptSensitive } from "./chiffrement";
export * from "./types";
