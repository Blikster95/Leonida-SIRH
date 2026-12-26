/** Actions et niveaux du journal d'audit, identiques aux contraintes SQL (migration 0062). */
export const ACTIONS_SECURITE = [
  "LOGIN_SUCCESS",
  "LOGIN_FAILED",
  "ACCOUNT_LOCKED",
  "LOGOUT_IDLE",
  "PROXY_START",
  "PROXY_STOP",
  "PROXY_ACTION",
  "PASSWORD_CHANGED",
  "TWO_FACTOR_ENABLED",
  "TWO_FACTOR_DISABLED",
  "SENSITIVE_FIELD_REVEAL",
  "ROLE_CHANGED",
  "EXPORT_AUDIT_CSV",
  "RGPD_EXPORT",
  "RGPD_ERASURE",
  "RGPD_PURGE",
  "PAYROLL_VARIABLES_CHANGED",
  "PAYROLL_PERIOD_VALIDATED",
  "PAYROLL_DSN_EXPORTED",
  "EXPORT_DASHBOARD",
  "EMPLOYEE_CREATED",
  "ACTIVATION_LINK_CREATED",
  "ACTIVATION_LINK_REVOKED",
  "ACCOUNT_ACTIVATED",
  "EMPLOYEE_HIRE_CANCELLED",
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
  TWO_FACTOR_ENABLED: "info",
  TWO_FACTOR_DISABLED: "critical",
  SENSITIVE_FIELD_REVEAL: "warning",
  ROLE_CHANGED: "critical",
  EXPORT_AUDIT_CSV: "warning",
  RGPD_EXPORT: "warning",
  RGPD_ERASURE: "critical",
  RGPD_PURGE: "info",
  PAYROLL_VARIABLES_CHANGED: "info",
  PAYROLL_PERIOD_VALIDATED: "warning",
  PAYROLL_DSN_EXPORTED: "warning",
  EXPORT_DASHBOARD: "info",
  EMPLOYEE_CREATED: "info",
  ACTIVATION_LINK_CREATED: "warning",
  ACTIVATION_LINK_REVOKED: "info",
  ACCOUNT_ACTIVATED: "warning",
  EMPLOYEE_HIRE_CANCELLED: "warning",
};

export const LIBELLES_ACTIONS: Record<ActionSecurite, string> = {
  LOGIN_SUCCESS: "Connexion réussie",
  LOGIN_FAILED: "Échec de connexion",
  ACCOUNT_LOCKED: "Compte bloqué",
  LOGOUT_IDLE: "Déconnexion pour inactivité",
  PROXY_START: "Mode proxy : début",
  PROXY_STOP: "Mode proxy : fin",
  PROXY_ACTION: "Mode proxy : action",
  PASSWORD_CHANGED: "Mot de passe changé",
  TWO_FACTOR_ENABLED: "Double authentification activée",
  TWO_FACTOR_DISABLED: "Double authentification désactivée",
  SENSITIVE_FIELD_REVEAL: "Donnée sensible révélée",
  ROLE_CHANGED: "Rôle modifié",
  EXPORT_AUDIT_CSV: "Export du journal",
  RGPD_EXPORT: "RGPD : export de données",
  RGPD_ERASURE: "RGPD : effacement (art. 17)",
  RGPD_PURGE: "RGPD : purge de conservation",
  PAYROLL_VARIABLES_CHANGED: "Paie : variables modifiées",
  PAYROLL_PERIOD_VALIDATED: "Paie : période validée",
  PAYROLL_DSN_EXPORTED: "Paie : export DSN",
  EXPORT_DASHBOARD: "Export du tableau de bord RH",
  EMPLOYEE_CREATED: "Salarié créé",
  ACTIVATION_LINK_CREATED: "Lien d'activation créé",
  ACTIVATION_LINK_REVOKED: "Lien d'activation annulé",
  ACCOUNT_ACTIVATED: "Compte activé",
  EMPLOYEE_HIRE_CANCELLED: "Embauche annulée",
};
export const LIBELLES_SEVERITES: Record<Severite, string> = { info: "Information", warning: "Attention", critical: "Critique" };

export type ValeurJson = string | number | boolean | null | ValeurJson[] | { [cle: string]: ValeurJson };
export type Metadonnees = { [cle: string]: ValeurJson };
