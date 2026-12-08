-- Étape 22 : ADP, « Protection sociale » (mutuelle et prévoyance, service RH et RH_ADMIN) et conjoint du dossier personnel.
-- Les périodes d'adhésion sont propres à la protection sociale (distinctes des périodes de contrat) : une période
-- ouverte (date_fin vide) court tant que le salarié est présent, donc elle est reconduite d'office sur chaque nouvelle
-- période de contrat (renouvellement de CDD, passage en CDI, avenant), sans recopie.
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations.

-- 1. Conjoint / partenaire de PACS (renseigné seulement si marié(e) ou pacsé(e)).
alter table public.adp_dossiers_personnels add column if not exists conjoint_nom text;
alter table public.adp_dossiers_personnels drop constraint if exists adp_dossiers_conjoint_chk;
alter table public.adp_dossiers_personnels add constraint adp_dossiers_conjoint_chk check (
  conjoint_nom is null or (char_length(conjoint_nom) between 1 and 120 and situation_familiale in ('MARIE', 'PACSE'))
);

-- 2. Périodes d'adhésion groupées : chaque période porte l'état complet des deux couvertures.
create table if not exists public.adp_protection_periodes (
  id                 bigint generated always as identity primary key,
  id_collaborateur   integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  date_debut         date not null,
  date_fin           date,
  mutuelle           text not null check (mutuelle in ('ADHERENT', 'NON_ADHERENT')),
  motif_dispense     text check (motif_dispense in ('AUTRE_COUVERTURE', 'TEMPS_PARTIEL', 'SUSPENDU')),
  contrat_mutuelle   text check (contrat_mutuelle in ('STANDARD', 'STANDARD_OPTION', 'STANDARD_FAMILLE', 'STANDARD_OPTION_FAMILLE')),
  option_mutuelle    text check (option_mutuelle in ('OPTION_1', 'OPTION_2')),
  prevoyance         text not null check (prevoyance in ('ADHERENT', 'NON_ADHERENT')),
  formule_prevoyance text check (formule_prevoyance in ('STANDARD', 'AVANCE')),
  id_auteur          integer references public.collaborateurs (id_collaborateur) on delete set null,
  modifie_le         timestamptz not null default now(),
  constraint adp_protection_dates_chk check (date_fin is null or date_fin >= date_debut),
  -- Adhérent : contrat obligatoire, pas de motif ; non adhérent : motif obligatoire, pas de contrat.
  constraint adp_protection_mutuelle_chk check (
    (mutuelle = 'ADHERENT' and contrat_mutuelle is not null and motif_dispense is null)
    or (mutuelle = 'NON_ADHERENT' and motif_dispense is not null and contrat_mutuelle is null and option_mutuelle is null)
  ),
  -- Choix de l'option exigé pour les contrats « avec option », interdit sinon.
  constraint adp_protection_option_chk check (
    (contrat_mutuelle in ('STANDARD_OPTION', 'STANDARD_OPTION_FAMILLE')) = (option_mutuelle is not null)
    or contrat_mutuelle is null
  ),
  constraint adp_protection_prevoyance_chk check ((prevoyance = 'ADHERENT') = (formule_prevoyance is not null)),
  constraint adp_protection_debut_unique unique (id_collaborateur, date_debut)
);
create index if not exists adp_protection_periodes_collaborateur_idx on public.adp_protection_periodes (id_collaborateur, date_debut);

-- 3. Ayants droit rattachés à une période (contrats « avec famille ») : conjoint du dossier ou personne à charge.
create table if not exists public.adp_protection_ayants_droit (
  id          bigint generated always as identity primary key,
  id_periode  bigint not null references public.adp_protection_periodes (id) on delete cascade,
  type        text not null check (type in ('CONJOINT', 'PERSONNE')),
  id_personne bigint references public.adp_personnes_a_charge (id) on delete cascade,
  constraint adp_ayants_droit_type_chk check ((type = 'PERSONNE') = (id_personne is not null))
);
create unique index if not exists adp_ayants_droit_conjoint_uidx on public.adp_protection_ayants_droit (id_periode) where type = 'CONJOINT';
create unique index if not exists adp_ayants_droit_personne_uidx on public.adp_protection_ayants_droit (id_periode, id_personne) where type = 'PERSONNE';

alter table public.adp_protection_periodes enable row level security;
revoke all on public.adp_protection_periodes from anon, authenticated;
alter table public.adp_protection_ayants_droit enable row level security;
revoke all on public.adp_protection_ayants_droit from anon, authenticated;

-- 4. Initialisation : tout salarié présent sans adhésion reçoit « Mutuelle : Adhérent — Standard » et
-- « Prévoyance : Adhérent — Standard », à compter du début de sa première période de contrat (sinon son embauche).
insert into public.adp_protection_periodes (id_collaborateur, date_debut, mutuelle, contrat_mutuelle, prevoyance, formule_prevoyance)
select c.id_collaborateur,
       coalesce((select min(p.date_debut) from public.adp_periodes_contrat p where p.id_collaborateur = c.id_collaborateur), c.date_embauche),
       'ADHERENT', 'STANDARD', 'ADHERENT', 'STANDARD'
  from public.collaborateurs c
 where (c.date_fin_contrat is null or c.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)
   and not exists (select 1 from public.adp_protection_periodes x where x.id_collaborateur = c.id_collaborateur);

-- 5. Chaque nouvel entrant (création dans l'ADP ou conversion d'un candidat recruté) reçoit la même couverture par défaut.
create or replace function public.adp_protection_par_defaut() returns trigger
language plpgsql as $$
begin
  insert into public.adp_protection_periodes (id_collaborateur, date_debut, mutuelle, contrat_mutuelle, prevoyance, formule_prevoyance)
  values (new.id_collaborateur, new.date_embauche, 'ADHERENT', 'STANDARD', 'ADHERENT', 'STANDARD')
  on conflict do nothing;
  return new;
end $$;
revoke all on function public.adp_protection_par_defaut() from public, anon, authenticated;

drop trigger if exists adp_protection_par_defaut_trg on public.collaborateurs;
create trigger adp_protection_par_defaut_trg after insert on public.collaborateurs
  for each row execute function public.adp_protection_par_defaut();
