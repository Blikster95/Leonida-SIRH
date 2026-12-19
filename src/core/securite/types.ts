/** Actions et niveaux du journal d'audit, identiques aux contraintes SQL (migrations 0044 et 0045). */
export const ACTIONS_SECURITE = [
  "LOGIN_SUCCESS",
  "LOGIN_FAILED",
  "ACCOUNT_LOCKED",
  "LOGOUT_IDLE",
  "PROXY_START",
  "PROXY_STOP",
  "PROXY_ACTION",
  "PASSWORD_CHANGED",
  "SENSITIVE_FIELD_REVEAL",
  "ROLE_CHANGED",
  "EXPORT_AUDIT_CSV",
] as const;
export type ActionSecurite = (typeof ACTIONS_SECURITE)[number];

export const SEVERITES = ["info", "warning", "critical"] as const;
export type Severite = (typeof SEVERITES)[number];

/** Niveau appliqué quand l'appelant n'en précise pas. */
export const SEVERITE_PAR_DEFAUT: Record<ActionSecurite, Severite> = {
  LOGIN_SUCCESS: "info",
  LOGIN_FAILED: "warning",
  ACCOUNT_LOCKED: "critical",
  LOGOUT_IDLE: "info",
  PROXY_START: "critical",
  PROXY_STOP: "info",
  PROXY_ACTION: "warning",
  PASSWORD_CHANGED: "warning",
  SENSITIVE_FIELD_REVEAL: "warning",
  ROLE_CHANGED: "critical",
  EXPORT_AUDIT_CSV: "warning",
};

export type ValeurJson = string | number | boolean | null | ValeurJson[] | { [cle: string]: ValeurJson };
export type Metadonnees = { [cle: string]: ValeurJson };
