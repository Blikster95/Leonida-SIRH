-- Étape 14 : messagerie interne « Mes échanges » (envoi réel, dossier Envoyés, pièces jointes).
-- Les mails entre collègues restent des lignes de public.alertes (une par destinataire : lu, corbeille, purge J+30),
-- mais sans module ni niveau : ils ne s'affichent jamais dans les 3 pastilles d'alertes.

-- Message envoyé, tel que l'expéditeur le retrouve dans « Envoyés » (Cci visible de lui seul).
create table if not exists public.messages_envois (
  id            bigint generated always as identity primary key,
  id_expediteur integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  objet         text not null check (char_length(objet) between 1 and 200),
  corps         text not null default '' check (char_length(corps) <= 20000),
  ids_a         integer[] not null default '{}',
  ids_cc        integer[] not null default '{}',
  ids_cci       integer[] not null default '{}',
  envoye_le     timestamptz not null default now(),
  constraint messages_envois_destinataire_chk check (cardinality(ids_a) + cardinality(ids_cc) + cardinality(ids_cci) > 0)
);
create index if not exists messages_envois_expediteur_idx on public.messages_envois (id_expediteur, envoye_le desc);

-- Notification de module : module et niveau renseignés ; mail interne : ni l'un ni l'autre.
alter table public.alertes alter column module drop not null;
alter table public.alertes alter column niveau drop not null;
alter table public.alertes add column if not exists id_envoi bigint
  references public.messages_envois (id) on delete cascade;
-- Champ par lequel ce destinataire a reçu le mail (seul un destinataire en Cci se sait en Cci).
alter table public.alertes add column if not exists type_destinataire text;

-- Les messages de collègues déjà présents (exemples) deviennent des mails : ils quittent les pastilles.
update public.alertes set module = null, niveau = null where id_expediteur is not null and module is not null;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'alertes_nature_chk') then
    alter table public.alertes add constraint alertes_nature_chk check ((module is null) = (niveau is null));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'alertes_type_destinataire_chk') then
    alter table public.alertes add constraint alertes_type_destinataire_chk
      check (type_destinataire is null or type_destinataire in ('A', 'CC', 'CCI'));
  end if;
end $$;
create index if not exists alertes_envoi_idx on public.alertes (id_envoi) where id_envoi is not null;

-- Pièces jointes : 25 Mo au plus par message, stockées en base par morceaux de 512 Kio.
-- id_envoi est nul tant que le message n'est pas envoyé (brouillon, purgé au bout de 24 h).
create table if not exists public.messages_pieces_jointes (
  id              bigint generated always as identity primary key,
  id_envoi        bigint references public.messages_envois (id) on delete cascade,
  id_proprietaire integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  nom             text not null check (char_length(nom) between 1 and 200),
  type_mime       text not null check (char_length(type_mime) between 1 and 100),
  taille          integer not null check (taille between 1 and 26214400),
  cree_le         timestamptz not null default now()
);
create index if not exists messages_pj_envoi_idx on public.messages_pieces_jointes (id_envoi);
create index if not exists messages_pj_brouillon_idx on public.messages_pieces_jointes (id_proprietaire, cree_le) where id_envoi is null;

create table if not exists public.messages_pj_morceaux (
  id_piece bigint not null references public.messages_pieces_jointes (id) on delete cascade,
  rang     integer not null check (rang >= 0),
  contenu  bytea not null check (octet_length(contenu) between 1 and 524288),
  primary key (id_piece, rang)
);

alter table public.messages_envois enable row level security;
alter table public.messages_pieces_jointes enable row level security;
alter table public.messages_pj_morceaux enable row level security;
revoke all on public.messages_envois, public.messages_pieces_jointes, public.messages_pj_morceaux from anon, authenticated;
