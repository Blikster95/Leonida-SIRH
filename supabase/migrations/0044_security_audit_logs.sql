-- Cybersécurité, étape 1 : journal d'audit de sécurité, en ajout seul (append-only).
-- Écrit uniquement par le serveur de l'application : `logSecurityEvent` (src/core/securite). Rejouable.
--
-- Identifiants de salariés volontairement SANS clé étrangère : un `on delete set null` modifierait le journal, et une
-- clé stricte bloquerait la purge des dossiers à 3 ans (adp_purger_dossiers_expires). Un matricule purgé peut être
-- réattribué : rapprocher `created_at` de la date d'embauche avant d'attribuer une ancienne ligne à un salarié.

create table if not exists public.security_audit_logs (
  id                bigint generated always as identity primary key,
  created_at        timestamptz not null default now(),
  -- Utilisateur réel ; null si personne n'est authentifié (échec de connexion).
  actor_user_id     integer check (actor_user_id > 0),
  -- Compte simulé en mode proxy, sinon identique à actor_user_id.
  effective_user_id integer check (effective_user_id > 0),
  action            text not null,
  resource_type     text check (char_length(resource_type) between 1 and 60),
  resource_id       text check (char_length(resource_id) between 1 and 100),
  -- Jamais de mot de passe, ni de NIR ou d'IBAN en clair (filtrés par logSecurityEvent).
  metadata          jsonb not null default '{}',
  ip_address        inet,
  user_agent        text check (char_length(user_agent) <= 400),
  severity          text not null,
  constraint security_audit_logs_action_chk check (action in (
    'LOGIN_SUCCESS', 'LOGIN_FAILED', 'ACCOUNT_LOCKED', 'LOGOUT_IDLE', 'PROXY_START', 'PROXY_STOP',
    'SENSITIVE_FIELD_REVEAL', 'ROLE_CHANGED', 'EXPORT_AUDIT_CSV'
  )),
  constraint security_audit_logs_severity_chk check (severity in ('info', 'warning', 'critical')),
  constraint security_audit_logs_metadata_chk check (jsonb_typeof(metadata) = 'object' and octet_length(metadata::text) <= 8192),
  constraint security_audit_logs_acteurs_chk check ((actor_user_id is null) = (effective_user_id is null))
);

create index if not exists security_audit_logs_date_idx on public.security_audit_logs (created_at desc, id desc);
create index if not exists security_audit_logs_action_idx on public.security_audit_logs (action, created_at desc);
create index if not exists security_audit_logs_acteur_idx on public.security_audit_logs (actor_user_id, created_at desc);

/* ---------- Ajout seul ---------- */

-- Le serveur se connecte avec le rôle propriétaire, que la RLS n'arrête pas : seul un trigger le bloque aussi.
create or replace function public.security_audit_logs_ajout_seul() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'security_audit_logs est en ajout seul : % interdit', tg_op using errcode = 'insufficient_privilege';
end $$;
revoke all on function public.security_audit_logs_ajout_seul() from public, anon, authenticated;

-- Par instruction : refusé même si aucune ligne n'est visée, et seul niveau possible pour TRUNCATE.
create or replace trigger security_audit_logs_ajout_seul_trg
  before update or delete or truncate on public.security_audit_logs
  for each statement execute function public.security_audit_logs_ajout_seul();
-- Reste actif même en mode réplication (session_replication_role = replica).
alter table public.security_audit_logs enable always trigger security_audit_logs_ajout_seul_trg;

/* ---------- Lecture réservée à RH_ADMIN ---------- */

alter table public.security_audit_logs enable row level security;
revoke all on public.security_audit_logs from public, anon, authenticated, service_role;

-- Rôle de lecture, sans connexion possible et inaccessible par l'API Supabase. Le serveur le prend le temps d'une
-- transaction, pour que la RLS s'applique réellement :
--   select set_config('app.id_collaborateur', '<id de la session>', true);
--   set local role securite_lecteur;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'securite_lecteur') then
    create role securite_lecteur nologin;
  end if;
  execute format('grant securite_lecteur to %I', current_user);
end $$;
grant usage on schema public to securite_lecteur;
grant select on public.security_audit_logs to securite_lecteur;

-- Rôle relu dans la table centrale : salarié présent et RH_ADMIN, sinon faux.
create or replace function public.securite_est_rh_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.collaborateurs c
     where c.id_collaborateur = nullif(current_setting('app.id_collaborateur', true), '')::integer
       and c.profil_acces = 'RH_ADMIN'
       and (c.date_fin_contrat is null or c.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)
  )
$$;
revoke all on function public.securite_est_rh_admin() from public, anon, authenticated;
grant execute on function public.securite_est_rh_admin() to securite_lecteur;

-- Aucune policy d'écriture : insertion, modification et suppression restent refusées à tout rôle soumis à la RLS.
drop policy if exists security_audit_logs_lecture_rh_admin on public.security_audit_logs;
create policy security_audit_logs_lecture_rh_admin on public.security_audit_logs
  for select to securite_lecteur using ((select public.securite_est_rh_admin()));
