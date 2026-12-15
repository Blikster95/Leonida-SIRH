-- Étape 35 : Paramétrage de l'Administration du personnel (onglet « Administration du personnel » de /parametrage).
-- Référentiels gérés par les RH / Admin et lus par src/modules/administration-personnel/ :
-- services, postes, sites, types de documents, catégories de tickets, régimes mutuelle / prévoyance et motifs.
-- Aucune suppression physique : `actif = false` retire un élément des menus de saisie, les fiches existantes le gardent.
-- Les codes déjà utilisés sont repris tels quels ; les contraintes CHECK figées sont remplacées par des clés étrangères.
-- Rejouable : `npm run db:migrate` n'écrase aucun libellé ni aucune activation déjà modifiés.

-- 1. Services
create table if not exists public.param_adp_services (
  code    text primary key check (code ~ '^[A-Z0-9_]{2,20}$'),
  libelle text not null check (char_length(libelle) between 2 and 80),
  actif   boolean not null default true,
  ordre   integer not null default 0
);
insert into public.param_adp_services (code, libelle, ordre) values
  ('DIR', 'Direction', 1), ('RH', 'Ressources humaines', 2), ('IT', 'Informatique', 3), ('VENTES', 'Ventes', 4),
  ('LOG', 'Logistique', 5), ('COMPTA', 'Comptabilité', 6), ('MKT', 'Marketing', 7), ('JUR', 'Juridique', 8),
  ('ACHAT', 'Achats', 9)
on conflict (code) do nothing;
-- Tout code déjà présent en base, même hors de cette liste, reste valide.
insert into public.param_adp_services (code, libelle, ordre)
select distinct s.code, s.code, 100
  from (select code_service as code from public.collaborateurs
        union select code_service from public.adp_periodes_contrat
        union select code_service from public.adp_postes) s
 where s.code ~ '^[A-Z0-9_]{2,20}$'
on conflict (code) do nothing;

-- 2. Postes : le référentiel existant (adp_postes) reçoit un identifiant, l'activation et son service en clé étrangère.
alter table public.adp_postes add column if not exists id bigint generated always as identity;
alter table public.adp_postes add column if not exists actif boolean not null default true;
create unique index if not exists adp_postes_id_idx on public.adp_postes (id);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'adp_postes_service_fk') then
    alter table public.adp_postes add constraint adp_postes_service_fk
      foreign key (code_service) references public.param_adp_services (code) on update cascade;
  end if;
end $$;

-- 3. Sites / établissements (le lieu de travail des contrats reste un texte : le libellé du site).
create table if not exists public.param_adp_sites (
  id      bigint generated always as identity primary key,
  libelle text not null unique check (char_length(libelle) between 1 and 120),
  adresse text check (adresse is null or char_length(adresse) between 1 and 160),
  actif   boolean not null default true
);
insert into public.param_adp_sites (libelle)
select distinct l.lieu
  from (select lieu_travail as lieu from public.adp_periodes_contrat union select lieu_travail from public.collaborateurs) l
 where l.lieu is not null
on conflict (libelle) do nothing;
-- Premier site : le siège déclaré dans la fiche Entreprise (migration 0034), une seule fois.
insert into public.param_adp_sites (libelle, adresse)
select 'Siège social', left(e.adresse_siege || ', ' || e.code_postal || ' ' || e.ville, 160)
  from public.parametrage_entreprise e
 where e.id = 1 and not exists (select 1 from public.param_adp_sites)
on conflict (libelle) do nothing;

-- 4. Types de documents (pièces justificatives de « Mon dossier »). « AUTRE » garde son libellé libre (adp_documents_autre_chk).
create table if not exists public.param_adp_types_documents (
  code        text primary key check (code ~ '^[A-Z0-9_]{2,40}$'),
  libelle     text not null check (char_length(libelle) between 2 and 120),
  obligatoire boolean not null default false,
  actif       boolean not null default true,
  ordre       integer not null default 0
);
insert into public.param_adp_types_documents (code, libelle, obligatoire, ordre) values
  ('IDENTITE', 'Pièce d''identité', true, 1),
  ('RIB', 'RIB', true, 2),
  ('SECURITE_SOCIALE', 'Attestation de Sécurité sociale', true, 3),
  ('DOMICILE', 'Justificatif de domicile', true, 4),
  ('TRANSPORT', 'Justificatif de transport', false, 5),
  ('AUTRE', 'Autre justificatif', false, 99)
on conflict (code) do nothing;
alter table public.adp_documents drop constraint if exists adp_documents_categorie_chk;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'adp_documents_categorie_fk') then
    alter table public.adp_documents add constraint adp_documents_categorie_fk
      foreign key (categorie) references public.param_adp_types_documents (code) on update cascade;
  end if;
end $$;

-- 5. Catégories de tickets RH
create table if not exists public.param_adp_categories_tickets (
  code    text primary key check (code ~ '^[A-Z0-9_]{2,40}$'),
  libelle text not null check (char_length(libelle) between 2 and 80),
  actif   boolean not null default true,
  ordre   integer not null default 0
);
insert into public.param_adp_categories_tickets (code, libelle, ordre) values
  ('PAIE', 'Paie & Rémunération', 1), ('CONTRAT', 'Contrat & Avenant', 2), ('PROTECTION', 'Mutuelle & Prévoyance', 3),
  ('CONGES', 'Congés & Absences', 4), ('ATTESTATION', 'Attestation / Document administratif', 5), ('AUTRE', 'Autre demande', 99)
on conflict (code) do nothing;
alter table public.adp_tickets drop constraint if exists adp_tickets_categorie_chk;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'adp_tickets_categorie_fk') then
    alter table public.adp_tickets add constraint adp_tickets_categorie_fk
      foreign key (categorie) references public.param_adp_categories_tickets (code) on update cascade;
  end if;
end $$;

-- 6. Mutuelle & Prévoyance : régimes (avec option / avec famille portés par le régime) et motifs.
create table if not exists public.param_adp_regimes_mutuelle (
  code         text primary key check (code ~ '^[A-Z0-9_]{2,40}$'),
  libelle      text not null check (char_length(libelle) between 2 and 120),
  avec_option  boolean not null default false,
  avec_famille boolean not null default false,
  actif        boolean not null default true,
  ordre        integer not null default 0
);
insert into public.param_adp_regimes_mutuelle (code, libelle, avec_option, avec_famille, ordre) values
  ('STANDARD', 'Standard', false, false, 1),
  ('STANDARD_OPTION', 'Standard avec option', true, false, 2),
  ('STANDARD_FAMILLE', 'Standard avec famille', false, true, 3),
  ('STANDARD_OPTION_FAMILLE', 'Standard avec option et famille', true, true, 4)
on conflict (code) do nothing;

create table if not exists public.param_adp_regimes_prevoyance (
  code    text primary key check (code ~ '^[A-Z0-9_]{2,40}$'),
  libelle text not null check (char_length(libelle) between 2 and 120),
  actif   boolean not null default true,
  ordre   integer not null default 0
);
insert into public.param_adp_regimes_prevoyance (code, libelle, ordre) values ('STANDARD', 'Standard', 1), ('AVANCE', 'Avancé', 2)
on conflict (code) do nothing;

-- Motifs : DISPENSE (non-adhésion à la mutuelle, utilisés par la fiche), MODIFICATION et RESILIATION (référentiel prêt).
create table if not exists public.param_adp_motifs_protection (
  code    text primary key check (code ~ '^[A-Z0-9_]{2,40}$'),
  type    text not null check (type in ('DISPENSE', 'MODIFICATION', 'RESILIATION')),
  libelle text not null check (char_length(libelle) between 2 and 120),
  actif   boolean not null default true,
  ordre   integer not null default 0
);
insert into public.param_adp_motifs_protection (code, type, libelle, ordre) values
  ('AUTRE_COUVERTURE', 'DISPENSE', 'Autre couverture', 1),
  ('TEMPS_PARTIEL', 'DISPENSE', 'Temps partiel', 2),
  ('SUSPENDU', 'DISPENSE', 'Suspendu', 3)
on conflict (code) do nothing;

-- Les listes figées des périodes de protection deviennent des clés étrangères ; la cohérence option / régime
-- (« option exigée pour un régime avec option ») est désormais contrôlée par l'application, le régime la portant.
alter table public.adp_protection_periodes drop constraint if exists adp_protection_periodes_contrat_mutuelle_check;
alter table public.adp_protection_periodes drop constraint if exists adp_protection_periodes_formule_prevoyance_check;
alter table public.adp_protection_periodes drop constraint if exists adp_protection_periodes_motif_dispense_check;
alter table public.adp_protection_periodes drop constraint if exists adp_protection_option_chk;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'adp_protection_contrat_fk') then
    alter table public.adp_protection_periodes add constraint adp_protection_contrat_fk
      foreign key (contrat_mutuelle) references public.param_adp_regimes_mutuelle (code) on update cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'adp_protection_formule_fk') then
    alter table public.adp_protection_periodes add constraint adp_protection_formule_fk
      foreign key (formule_prevoyance) references public.param_adp_regimes_prevoyance (code) on update cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'adp_protection_motif_fk') then
    alter table public.adp_protection_periodes add constraint adp_protection_motif_fk
      foreign key (motif_dispense) references public.param_adp_motifs_protection (code) on update cascade;
  end if;
end $$;

-- Données RH : aucun accès avec la clé publique (lecture et écriture côté serveur uniquement).
alter table public.param_adp_services enable row level security;
alter table public.param_adp_sites enable row level security;
alter table public.param_adp_types_documents enable row level security;
alter table public.param_adp_categories_tickets enable row level security;
alter table public.param_adp_regimes_mutuelle enable row level security;
alter table public.param_adp_regimes_prevoyance enable row level security;
alter table public.param_adp_motifs_protection enable row level security;
revoke all on public.param_adp_services, public.param_adp_sites, public.param_adp_types_documents,
  public.param_adp_categories_tickets, public.param_adp_regimes_mutuelle, public.param_adp_regimes_prevoyance,
  public.param_adp_motifs_protection from anon, authenticated;
