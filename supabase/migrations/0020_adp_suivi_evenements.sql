-- Étape 20 : ADP, « Suivi des événements » (onglet Événement, service RH et RH_ADMIN).
-- Les événements d'absence sont les demandes validées de la GTA (public.gta_demandes, hors télétravail et
-- heures supplémentaires) : aucune copie. Cette table garde seulement la trace des corrections faites par la RH
-- (dates d'origine, cases « Modifié » et « Supprimé »). Une suppression passe la demande GTA en ANNULEE.

create table if not exists public.adp_evenements_suivi (
  id_demande         integer primary key references public.gta_demandes (id) on delete cascade,
  id_collaborateur   integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  -- Dates de la demande GTA avant la première correction RH.
  date_debut_origine date not null,
  date_fin_origine   date not null,
  modifie            boolean not null default false,
  supprime           boolean not null default false,
  id_auteur          integer references public.collaborateurs (id_collaborateur) on delete set null,
  modifie_le         timestamptz not null default now(),
  constraint adp_evenements_suivi_dates_chk check (date_fin_origine >= date_debut_origine)
);
create index if not exists adp_evenements_suivi_collaborateur_idx on public.adp_evenements_suivi (id_collaborateur);

alter table public.adp_evenements_suivi enable row level security;
revoke all on public.adp_evenements_suivi from anon, authenticated;
