-- Étape 12 : GTA, Lot 1 : motifs favoris de la modale « Nouvelle demande », par collaborateur.
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations (aucune donnée saisie n'est écrasée).

-- Sans ligne : favoris par défaut (Télétravail, CP, RTT). Une liste vide est un choix du collaborateur.
create table if not exists public.gta_favoris (
  id_collaborateur integer primary key references public.collaborateurs (id_collaborateur) on delete cascade,
  -- Codes de `gta_demandes.type_demande`, dans l'ordre d'épinglage.
  types            text[] not null default '{}' check (cardinality(types) <= 30),
  updated_at       timestamptz not null default now()
);

-- Même politique que les autres tables : aucun accès avec la clé publique, lecture côté serveur uniquement.
alter table public.gta_favoris enable row level security;
revoke all on public.gta_favoris from anon, authenticated;
