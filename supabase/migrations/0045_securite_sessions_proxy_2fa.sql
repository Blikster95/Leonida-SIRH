-- Cybersécurité, étape 2 : mode proxy (compte simulé par un RH_ADMIN) et structure de la double authentification.
-- Tables lues et écrites uniquement par le serveur (src/core/auth). Rejouable.

/* ---------- Mode proxy ---------- */

-- L'état est tenu en base, rattaché à l'identifiant de session signé : rien à falsifier ni à rejouer côté navigateur.
create table if not exists public.securite_simulations (
  id         bigint generated always as identity primary key,
  id_session uuid not null,
  id_acteur  integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  id_cible   integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  debut_le   timestamptz not null default now(),
  fin_le     timestamptz,
  constraint securite_simulations_cible_chk check (id_cible <> id_acteur)
);
-- Une seule simulation en cours par session.
create unique index if not exists securite_simulations_active_idx
  on public.securite_simulations (id_session) where fin_le is null;
create index if not exists securite_simulations_acteur_idx on public.securite_simulations (id_acteur);
create index if not exists securite_simulations_cible_idx on public.securite_simulations (id_cible);

/* ---------- Double authentification (facultative, RH_ADMIN) ---------- */

-- Aucune ligne, ou active_le vide : le compte se connecte avec son seul mot de passe.
create table if not exists public.comptes_2fa (
  id_collaborateur integer primary key references public.comptes_acces (id_collaborateur) on delete cascade,
  -- Secret TOTP chiffré par le serveur (AES-256-GCM), jamais en clair.
  secret_chiffre   text not null,
  active_le        timestamptz,
  -- Dernière période de 30 s acceptée : un code ne sert qu'une fois.
  dernier_pas      bigint not null default 0,
  created_at       timestamptz not null default now()
);

alter table public.securite_simulations enable row level security;
alter table public.comptes_2fa enable row level security;
revoke all on public.securite_simulations, public.comptes_2fa from public, anon, authenticated, service_role;

/* ---------- Journal d'audit : deux actions de plus ---------- */
-- TWO_FACTOR_* viennent de la migration 0047 : sans elles, rejouer ce fichier échouerait dès qu'une telle ligne existe.

alter table public.security_audit_logs drop constraint if exists security_audit_logs_action_chk;
alter table public.security_audit_logs add constraint security_audit_logs_action_chk check (action in (
  'LOGIN_SUCCESS', 'LOGIN_FAILED', 'ACCOUNT_LOCKED', 'LOGOUT_IDLE', 'PROXY_START', 'PROXY_STOP', 'PROXY_ACTION',
  'PASSWORD_CHANGED', 'TWO_FACTOR_ENABLED', 'TWO_FACTOR_DISABLED', 'SENSITIVE_FIELD_REVEAL', 'ROLE_CHANGED', 'EXPORT_AUDIT_CSV',
  'RGPD_EXPORT', 'RGPD_ERASURE', 'RGPD_PURGE', 'PAYROLL_VARIABLES_CHANGED', 'PAYROLL_PERIOD_VALIDATED',
  'PAYROLL_DSN_EXPORTED', 'EXPORT_DASHBOARD',
  'EMPLOYEE_CREATED', 'ACTIVATION_LINK_CREATED', 'ACTIVATION_LINK_REVOKED', 'ACCOUNT_ACTIVATED', 'EMPLOYEE_HIRE_CANCELLED', 'EMPLOYEE_EXIT_RECORDED', 'EMPLOYEE_EXIT_CANCELLED', 'EXPORT_MONTHLY_VARIABLES'
));
