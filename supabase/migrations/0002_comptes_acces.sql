-- Étape 2 : comptes de connexion, séparés des données RH.
create table if not exists public.comptes_acces (
  id_collaborateur integer primary key references public.collaborateurs (id_collaborateur) on delete cascade,
  code_hash        text not null,
  -- Incrémentée à la déconnexion : invalide tous les jetons déjà émis.
  version_session  integer not null default 1,
  echecs           integer not null default 0,
  bloque_jusqua    timestamptz,
  created_at       timestamptz not null default now()
);

alter table public.comptes_acces enable row level security;
revoke all on public.comptes_acces from anon, authenticated;
