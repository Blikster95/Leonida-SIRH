-- ADP Lot 5 : tickets RH. Un salarié ouvre un ticket ; son RH référent et son RRH référent (période de contrat en
-- vigueur) lui répondent dans un fil de discussion, avec une pièce jointe facultative par message.
-- Pièces jointes stockées en base par morceaux de 512 Kio (comme les documents administratifs), 10 Mo au plus.
-- Rétention : tout est supprimé en cascade avec le salarié (purge à 3 ans après la sortie, migration 0021).
-- Idempotente : rejouée par scripts/migrate.mjs.

create table if not exists public.adp_tickets (
  id                 bigint generated always as identity primary key,
  -- Numéro lisible, dérivé de l'identifiant : TK-000042.
  numero_ticket      text generated always as ('TK-' || lpad(id::text, 6, '0')) stored,
  matricule_salarie  integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  -- Référents de la période en vigueur à l'ouverture (trace) ; l'accès suit les référents en vigueur.
  rh_referent_id     integer references public.collaborateurs (id_collaborateur) on delete set null,
  rrh_referent_id    integer references public.collaborateurs (id_collaborateur) on delete set null,
  categorie          text not null,
  objet              text not null,
  -- OUVERT : nouveau, sans réponse RH ; EN_ATTENTE_REPONSE : le RH a répondu, la main est au salarié ;
  -- EN_COURS : le salarié a répondu, la main est au RH ; CLOTURE.
  statut             text not null default 'OUVERT',
  date_creation      timestamptz not null default now(),
  date_maj           timestamptz not null default now(),
  date_cloture       timestamptz,
  cloture_par        integer references public.collaborateurs (id_collaborateur) on delete set null,
  constraint adp_tickets_categorie_chk check (categorie in ('PAIE', 'CONTRAT', 'PROTECTION', 'CONGES', 'ATTESTATION', 'AUTRE')),
  constraint adp_tickets_objet_chk check (char_length(objet) between 1 and 150),
  constraint adp_tickets_statut_chk check (statut in ('OUVERT', 'EN_COURS', 'EN_ATTENTE_REPONSE', 'CLOTURE')),
  constraint adp_tickets_cloture_chk check ((statut = 'CLOTURE') = (date_cloture is not null))
);
create unique index if not exists adp_tickets_numero_idx on public.adp_tickets (numero_ticket);
create index if not exists adp_tickets_salarie_idx on public.adp_tickets (matricule_salarie, date_maj desc);

create table if not exists public.adp_tickets_messages (
  id         bigint generated always as identity primary key,
  id_ticket  bigint not null references public.adp_tickets (id) on delete cascade,
  auteur     integer references public.collaborateurs (id_collaborateur) on delete set null,
  corps      text not null check (char_length(corps) between 1 and 5000),
  date_envoi timestamptz not null default now()
);
create index if not exists adp_tickets_messages_ticket_idx on public.adp_tickets_messages (id_ticket, date_envoi, id);

-- Pièce jointe : téléversée d'abord (id_message null, complet = false), puis rattachée au message à son envoi.
create table if not exists public.adp_tickets_pieces (
  id            bigint generated always as identity primary key,
  id_message    bigint unique references public.adp_tickets_messages (id) on delete cascade,
  depose_par    integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  nom_fichier   text not null check (char_length(nom_fichier) between 1 and 200),
  type_mime     text not null check (type_mime in ('application/pdf', 'image/jpeg', 'image/png')),
  taille_octets integer not null check (taille_octets between 1 and 10485760),
  complet       boolean not null default false,
  cree_le       timestamptz not null default now()
);

create table if not exists public.adp_tickets_pieces_morceaux (
  id_piece bigint not null references public.adp_tickets_pieces (id) on delete cascade,
  rang     integer not null check (rang >= 0),
  contenu  bytea not null check (octet_length(contenu) between 1 and 524288),
  primary key (id_piece, rang)
);

alter table public.adp_tickets enable row level security;
revoke all on public.adp_tickets from anon, authenticated;
alter table public.adp_tickets_messages enable row level security;
revoke all on public.adp_tickets_messages from anon, authenticated;
alter table public.adp_tickets_pieces enable row level security;
revoke all on public.adp_tickets_pieces from anon, authenticated;
alter table public.adp_tickets_pieces_morceaux enable row level security;
revoke all on public.adp_tickets_pieces_morceaux from anon, authenticated;
