-- Étape 9 : GTA, Lot 2 (Espace Expert). Journal des régularisations manuelles de soldes.
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations.

create table if not exists public.gta_regularisations (
  id               bigint generated always as identity primary key,
  -- Sans cascade : la trace d'une correction de solde survit à la fiche salarié.
  id_collaborateur integer not null references public.collaborateurs (id_collaborateur),
  -- CP et RTT : public.collaborateurs (jours) ; RECUP : public.gta_compteurs_recup (heures).
  compteur         text not null check (compteur in ('CP', 'RTT', 'RECUP')),
  ancienne_valeur  numeric(6,2) not null,
  nouvelle_valeur  numeric(6,2) not null check (nouvelle_valeur >= 0),
  ecart            numeric(6,2) generated always as (nouvelle_valeur - ancienne_valeur) stored,
  motif            text not null check (char_length(btrim(motif)) between 3 and 500),
  id_auteur        integer references public.collaborateurs (id_collaborateur) on delete set null,
  created_at       timestamptz not null default now(),
  constraint gta_regularisations_ecart_chk check (nouvelle_valeur <> ancienne_valeur)
);

create index if not exists gta_regularisations_collaborateur_idx
  on public.gta_regularisations (id_collaborateur, created_at desc);

-- Planning et récapitulatif mensuels : recherche des demandes par période.
create index if not exists gta_demandes_periode_idx on public.gta_demandes (date_debut, date_fin)
  where statut in ('EN_ATTENTE', 'VALIDEE');

alter table public.gta_regularisations enable row level security;
revoke all on public.gta_regularisations from anon, authenticated;
