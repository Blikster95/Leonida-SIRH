-- Étape 61 : liens d'activation des comptes et rattachement d'une candidature à une fiche existante (module Parcours, lot 3).
-- Uniquement additive et rejouable (`npm run db:migrate` réapplique toutes les migrations).

-- 1. Liens d'activation : le lien lui-même n'est jamais conservé, seulement son empreinte SHA-256. `comptes_acces` ne change pas :
-- sa ligne n'est créée qu'à l'activation, avec le mot de passe choisi par le salarié.
create table if not exists public.comptes_activations (
  id               bigint generated always as identity primary key,
  id_collaborateur integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  empreinte        text not null unique check (empreinte ~ '^[0-9a-f]{64}$'),
  -- 7 jours à partir de l'embauche, ou de la création du lien si elle est plus tardive.
  expire_le        timestamptz not null,
  cree_par         integer references public.collaborateurs (id_collaborateur) on delete set null,
  cree_le          timestamptz not null default now(),
  utilise_le       timestamptz,
  -- Remplacé par un lien plus récent, ou annulé par le service RH.
  annule_le        timestamptz,
  constraint comptes_activations_fin_chk check (utilise_le is null or annule_le is null)
);
-- Un seul lien utilisable par salarié, même si deux RH en créent un en même temps.
create unique index if not exists comptes_activations_en_cours_uidx
  on public.comptes_activations (id_collaborateur) where utilise_le is null and annule_le is null;
create index if not exists comptes_activations_collaborateur_idx on public.comptes_activations (id_collaborateur);
create index if not exists comptes_activations_cree_par_idx on public.comptes_activations (cree_par);
alter table public.comptes_activations enable row level security;
revoke all on public.comptes_activations from public, anon, authenticated, service_role;

-- 2. Candidature rattachée après coup à une fiche existante (vide si la fiche a été créée depuis la candidature).
alter table public.parcours_embauches add column if not exists rattache_par integer references public.collaborateurs (id_collaborateur) on delete set null;
alter table public.parcours_embauches add column if not exists rattache_le timestamptz;
create index if not exists parcours_embauches_rattache_par_idx on public.parcours_embauches (rattache_par);

-- 3. Journal d'audit : quatre actions de plus. Liste identique à celle des migrations 0045, 0047, 0048, 0055 à 0057 et 0059, pour que
-- les rejouer reste possible dès qu'une telle ligne existe.
alter table public.security_audit_logs drop constraint if exists security_audit_logs_action_chk;
alter table public.security_audit_logs add constraint security_audit_logs_action_chk check (action in (
  'LOGIN_SUCCESS', 'LOGIN_FAILED', 'ACCOUNT_LOCKED', 'LOGOUT_IDLE', 'PROXY_START', 'PROXY_STOP', 'PROXY_ACTION',
  'PASSWORD_CHANGED', 'TWO_FACTOR_ENABLED', 'TWO_FACTOR_DISABLED', 'SENSITIVE_FIELD_REVEAL', 'ROLE_CHANGED', 'EXPORT_AUDIT_CSV',
  'RGPD_EXPORT', 'RGPD_ERASURE', 'RGPD_PURGE', 'PAYROLL_VARIABLES_CHANGED', 'PAYROLL_PERIOD_VALIDATED',
  'PAYROLL_DSN_EXPORTED', 'EXPORT_DASHBOARD',
  'EMPLOYEE_CREATED', 'ACTIVATION_LINK_CREATED', 'ACTIVATION_LINK_REVOKED', 'ACCOUNT_ACTIVATED', 'EMPLOYEE_HIRE_CANCELLED', 'EMPLOYEE_EXIT_RECORDED', 'EMPLOYEE_EXIT_CANCELLED', 'EXPORT_MONTHLY_VARIABLES'
));
