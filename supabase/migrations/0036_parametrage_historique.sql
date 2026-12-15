-- Paramétrage : journal des actions (onglet « Historique »).
-- Une ligne par action du module Paramétrage (Entreprise, Cycles de travail, référentiels de l'ADP).
-- Le message est figé à l'écriture (date à Paris, auteur, libellés du moment) : il reste lisible même
-- si l'élément est renommé plus tard. Rejouable.

create table if not exists public.parametrage_historique (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  utilisateur_id integer references public.collaborateurs (id_collaborateur) on delete set null,
  utilisateur_nom text not null,
  section text not null,
  action text not null,
  message text not null,
  constraint parametrage_historique_section_chk check (section in (
    'Entreprise', 'Cycles de travail', 'Services', 'Postes', 'Sites', 'Types de documents',
    'Catégories de tickets', 'Mutuelle & Prévoyance'
  )),
  constraint parametrage_historique_action_chk check (action in ('AJOUT', 'MODIFICATION', 'DESACTIVATION', 'REACTIVATION', 'SUPPRESSION'))
);

create index if not exists parametrage_historique_date_idx on public.parametrage_historique (created_at desc, id desc);
create index if not exists parametrage_historique_section_idx on public.parametrage_historique (section, created_at desc);

-- Accès uniquement par le serveur de l'application (comme les autres tables du module).
alter table public.parametrage_historique enable row level security;
revoke all on public.parametrage_historique from anon, authenticated;
