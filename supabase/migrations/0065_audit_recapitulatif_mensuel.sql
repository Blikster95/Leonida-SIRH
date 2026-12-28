-- Étape 65 : journal d'audit, export du récapitulatif mensuel des variables en Excel, CSV ou PDF (EXPORT_MONTHLY_VARIABLES).
-- Aucune donnée n'est modifiée. Rejouable. Liste identique à celle des migrations 0045, 0047, 0048, 0055 à 0057, 0059 et 0061 à 0063,
-- pour que les rejouer reste possible dès qu'une telle ligne existe.
-- À appliquer AVANT de déployer le code : sans elle, chaque export du récapitulatif est refusé, faute de trace.

alter table public.security_audit_logs drop constraint if exists security_audit_logs_action_chk;
alter table public.security_audit_logs add constraint security_audit_logs_action_chk check (action in (
  'LOGIN_SUCCESS', 'LOGIN_FAILED', 'ACCOUNT_LOCKED', 'LOGOUT_IDLE', 'PROXY_START', 'PROXY_STOP', 'PROXY_ACTION',
  'PASSWORD_CHANGED', 'TWO_FACTOR_ENABLED', 'TWO_FACTOR_DISABLED', 'SENSITIVE_FIELD_REVEAL', 'ROLE_CHANGED', 'EXPORT_AUDIT_CSV',
  'RGPD_EXPORT', 'RGPD_ERASURE', 'RGPD_PURGE', 'PAYROLL_VARIABLES_CHANGED', 'PAYROLL_PERIOD_VALIDATED',
  'PAYROLL_DSN_EXPORTED', 'EXPORT_DASHBOARD',
  'EMPLOYEE_CREATED', 'ACTIVATION_LINK_CREATED', 'ACTIVATION_LINK_REVOKED', 'ACCOUNT_ACTIVATED', 'EMPLOYEE_HIRE_CANCELLED', 'EMPLOYEE_EXIT_RECORDED', 'EMPLOYEE_EXIT_CANCELLED', 'EXPORT_MONTHLY_VARIABLES'
));
