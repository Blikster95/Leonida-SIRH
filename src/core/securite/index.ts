/**
 * Socle de sécurité (côté serveur) :
 *   import { logSecurityEvent } from "@/core/securite";
 *   await logSecurityEvent({ action: "LOGIN_SUCCESS", acteur: u.id, ressource: { type: "compte", id: u.id } });
 * Un composant client importe les constantes depuis "@/core/securite/types".
 */
export { logSecurityEvent, type EvenementSecurite } from "./journal";
export { chiffrementConfigure, decryptSensitive, encryptSensitive } from "./chiffrement";
export { FILTRE_PROXY, lireJournal, type FiltresJournal, type LigneJournal } from "./lecture";
export { purgerEtTracer } from "./purge";
export { candidatureConservee, cooptationConservee, salarieConserve } from "./conservation";
export * from "./types";
