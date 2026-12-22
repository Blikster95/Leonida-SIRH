-- Module Formation – corrections de recette des Lots 1 et 2. Migration idempotente.
--   CF-29 : liste paramétrable des modalités détaillées (classe virtuelle, blended…), rattachée à la modalité de base.
--   BS-25, BS-26 : justificatifs (attestation, feuille d'émargement, certificat) déposés par réalisation.
--   BS-21 (À VALIDER) : session complète → refus (défaut) ou liste d'attente.
--   BS-34 (À VALIDER) : dépassement de l'enveloppe → dérogation RH motivée obligatoire (défaut) ou simple alerte.
--   BS-33 : date de la dernière alerte « 80 % » par enveloppe (une seule notification par franchissement).

alter table public.formation_listes drop constraint if exists formation_listes_type_check;
alter table public.formation_listes add constraint formation_listes_type_check
  check (type in ('THEME', 'ORGANISME', 'LANGUE', 'MOTIF_ANNULATION', 'MODALITE'));
insert into public.formation_listes (type, libelle, ordre) values
  ('MODALITE', 'Présentiel en salle', 1), ('MODALITE', 'Classe virtuelle', 2), ('MODALITE', 'E-learning en autonomie', 3),
  ('MODALITE', 'Blended (mixte)', 4), ('MODALITE', 'Formation en situation de travail (AFEST)', 5)
on conflict (type, libelle) do nothing;
alter table public.formation_formations add column if not exists id_modalite_detail bigint references public.formation_listes (id);

create table if not exists public.formation_justificatifs (
  id             bigint generated always as identity primary key,
  id_realisation bigint not null references public.formation_realisations (id) on delete cascade,
  nature         text not null default 'ATTESTATION' check (nature in ('ATTESTATION', 'EMARGEMENT', 'CERTIFICAT', 'AUTRE')),
  nom_fichier    text not null check (char_length(nom_fichier) between 1 and 200),
  type_mime      text not null check (type_mime in (
                   'application/pdf',
                   'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                   'application/vnd.openxmlformats-officedocument.presentationml.presentation',
                   'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                   'image/png', 'image/jpeg')),
  taille         integer not null check (taille > 0 and taille <= 972800),
  contenu        bytea not null,
  id_auteur      integer references public.collaborateurs (id_collaborateur),
  ajoute_le      timestamptz not null default now()
);
create index if not exists formation_justificatifs_realisation_idx on public.formation_justificatifs (id_realisation);
alter table public.formation_justificatifs enable row level security;

create table if not exists public.formation_alertes_budget (
  code_service text not null,
  annee        integer not null,
  niveau       text not null check (niveau in ('ATTENTION', 'DEPASSE')),
  alerte_le    timestamptz not null default now(),
  primary key (code_service, annee, niveau)
);
alter table public.formation_alertes_budget enable row level security;

insert into public.formation_parametres (cle, valeur, description) values
  ('session_complete_liste_attente', 'false', 'Lot 2, F2-10, point À VALIDER. false : une session complète refuse l’inscription ; true : le participant est placé en liste d’attente.'),
  ('budget_derogation_obligatoire', 'true', 'Lot 2, F2-23, point À VALIDER. true : au-delà de 100 % de l’enveloppe, l’acceptation RH exige une dérogation motivée et tracée ; false : simple alerte non bloquante.')
on conflict (cle) do nothing;

-- BS-24 : supports d'un module e-learning interne ouverts par le salarié (démarrage puis fin automatiques).
create table if not exists public.formation_supports_consultes (
  id_realisation bigint not null references public.formation_realisations (id) on delete cascade,
  id_support     bigint not null references public.formation_supports (id) on delete cascade,
  consulte_le    timestamptz not null default now(),
  primary key (id_realisation, id_support)
);
alter table public.formation_supports_consultes enable row level security;
