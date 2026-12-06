-- Étape 19 : contacts favoris de la messagerie « Mes échanges ».
-- Chaque salarié connecté (id_utilisateur) choisit ses favoris (id_favori) parmi les salariés de la table centrale.

create table if not exists public.messages_favoris (
  id_utilisateur integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  id_favori      integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  ajoute_le      timestamptz not null default now(),
  -- Unicité : un salarié n'apparaît qu'une fois dans les favoris d'un utilisateur.
  primary key (id_utilisateur, id_favori),
  constraint messages_favoris_soi_meme_chk check (id_utilisateur <> id_favori)
);

alter table public.messages_favoris enable row level security;
revoke all on public.messages_favoris from anon, authenticated;
