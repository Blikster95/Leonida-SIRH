-- Étape 64 (bis) : module Parcours, intégration d'un salarié (onglet « Intégration », « Mon espace » du salarié).
-- Numéro réservé à cette étape ; indépendante de 0064_retrait_paie.sql, qui porte le même numéro (l'ordre entre les deux est sans effet).
-- Uniquement additive et rejouable : 4 tables et un déclencheur, aucune donnée existante modifiée, aucune nouvelle action d'audit.
-- À appliquer seule : node scripts/migrate.mjs 0064_parcours_integration.sql. Sans elle, l'onglet l'indique et l'embauche fonctionne comme avant.

-- 1. Checklist d'arrivée et matériel. Un élément jamais modifié n'a pas de ligne : il est « En attente » (liste dans reglesIntegration.ts).
create table if not exists public.parcours_integration_elements (
  id                  bigint generated always as identity primary key,
  id_collaborateur    integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  code                text not null,
  libelle             text not null constraint parcours_integration_libelle_chk check (char_length(libelle) between 1 and 80),
  statut              text not null default 'EN_ATTENTE'
                        constraint parcours_integration_statut_chk check (statut in ('EN_ATTENTE', 'A_COMMANDER', 'PRET', 'REMIS')),
  date_remise         date,
  -- Validation : par le salarié depuis « Mon espace », ou par le service RH. Le compte peut être supprimé ensuite, la date reste.
  valide_par_salarie  boolean not null default false,
  valide_par          integer references public.collaborateurs (id_collaborateur) on delete set null,
  valide_le           timestamptz,
  modifie_le          timestamptz not null default now(),
  constraint parcours_integration_elements_uk unique (id_collaborateur, code),
  constraint parcours_integration_remise_chk check ((statut = 'REMIS') = (date_remise is not null) and (statut = 'REMIS') = (valide_le is not null))
);
create index if not exists parcours_integration_elements_valide_par_idx on public.parcours_integration_elements (valide_par);

-- 2. Journée d'intégration, affichée dans le planning du salarié.
create table if not exists public.parcours_journees_integration (
  id_collaborateur    integer primary key references public.collaborateurs (id_collaborateur) on delete cascade,
  date_journee        date not null,
  creneau             text not null default 'JOURNEE'
                        constraint parcours_journees_creneau_chk check (creneau in ('MATIN', 'APRES_MIDI', 'JOURNEE')),
  saisie_par          integer references public.collaborateurs (id_collaborateur) on delete set null,
  saisie_le           timestamptz not null default now(),
  valide_par_salarie  boolean not null default false,
  valide_par          integer references public.collaborateurs (id_collaborateur) on delete set null,
  valide_le           timestamptz
);
create index if not exists parcours_journees_saisie_par_idx on public.parcours_journees_integration (saisie_par);
create index if not exists parcours_journees_valide_par_idx on public.parcours_journees_integration (valide_par);

-- 3. Entretiens de période d'essai. Le manager est toujours relu dans la fiche centrale (id_manager), jamais recopié ici.
create table if not exists public.parcours_entretiens_essai (
  id                bigint generated always as identity primary key,
  id_collaborateur  integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  type              text not null constraint parcours_entretiens_type_chk check (type in ('MI_PARCOURS', 'FIN_14J', 'RENOUVELLEMENT_21J')),
  -- Date et créneau en vigueur : proposés, puis ceux validés par le manager.
  date_prevue       date not null,
  creneau           text not null default 'MATIN' constraint parcours_entretiens_creneau_chk check (creneau in ('MATIN', 'APRES_MIDI')),
  statut            text not null default 'A_VALIDER' constraint parcours_entretiens_statut_chk check (statut in ('A_VALIDER', 'VALIDE')),
  -- Contrat et fin d'essai qui ont servi au calcul : une différence avec le contrat actuel impose de recalculer.
  debut_contrat     date not null,
  fin_essai         date not null,
  date_validee      date,
  valide_par        integer references public.collaborateurs (id_collaborateur) on delete set null,
  valide_le         timestamptz,
  cree_le           timestamptz not null default now(),
  constraint parcours_entretiens_uk unique (id_collaborateur, type),
  constraint parcours_entretiens_validation_chk check ((statut = 'VALIDE') = (date_validee is not null) and (statut = 'VALIDE') = (valide_le is not null))
);
create index if not exists parcours_entretiens_valide_par_idx on public.parcours_entretiens_essai (valide_par);

-- 4. Renouvellements de période d'essai (CDI, une seule fois par contrat). La date en vigueur reste celle du contrat (adp_periodes_contrat).
create table if not exists public.parcours_renouvellements_essai (
  id                bigint generated always as identity primary key,
  id_collaborateur  integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  debut_contrat     date not null,
  ancienne_fin      date not null,
  nouvelle_fin      date not null,
  renouvele_par     integer references public.collaborateurs (id_collaborateur) on delete set null,
  renouvele_le      timestamptz not null default now(),
  constraint parcours_renouvellements_uk unique (id_collaborateur, debut_contrat),
  constraint parcours_renouvellements_dates_chk check (nouvelle_fin > ancienne_fin)
);
create index if not exists parcours_renouvellements_par_idx on public.parcours_renouvellements_essai (renouvele_par);

-- 5. Fiche supprimée (embauche annulée, effacement RGPD) : les notifications d'autres personnes qui la citent partent avec elle.
create or replace function public.parcours_effacer_alertes_integration() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.alertes
   where lien = '/parcours?onglet=integration&salarie=' || old.id_collaborateur
      or lien in (select '/parcours/entretiens?entretien=' || e.id from public.parcours_entretiens_essai e where e.id_collaborateur = old.id_collaborateur);
  return old;
end $$;
revoke all on function public.parcours_effacer_alertes_integration() from public, anon, authenticated;
drop trigger if exists parcours_effacer_alertes_integration_trg on public.collaborateurs;
create trigger parcours_effacer_alertes_integration_trg before delete on public.collaborateurs
  for each row execute function public.parcours_effacer_alertes_integration();

alter table public.parcours_integration_elements enable row level security;
revoke all on public.parcours_integration_elements from anon, authenticated;
alter table public.parcours_journees_integration enable row level security;
revoke all on public.parcours_journees_integration from anon, authenticated;
alter table public.parcours_entretiens_essai enable row level security;
revoke all on public.parcours_entretiens_essai from anon, authenticated;
alter table public.parcours_renouvellements_essai enable row level security;
revoke all on public.parcours_renouvellements_essai from anon, authenticated;
