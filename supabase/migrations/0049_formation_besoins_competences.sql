-- Formation, Lots 2 et 3 (EB Lot 2 – Besoins et suivi, EB Lot 3 – Référentiel de compétences, v0.1 du 16/12/2026).
--   Lot 2 : besoins de formation (double validation), réalisations planifiées et datées, listes d'attente,
--           enveloppes budgétaires par équipe (service) et par année, profil de lecture budgétaire.
--   Lot 3 : familles de compétences, référentiel administrable (archivage, fusion), notes de 1 à 10 avec circuit
--           de validation, historique des notes (évolution, retour arrière), seuils d'analyse.
-- Numérotée 0049 pour ne pas entrer en conflit avec les migrations 0037 à 0048 des autres modules.
-- Rejouable : create if not exists, on conflict do nothing, contraintes recréées.

-- Origine « FORMATION » du centre de notifications (déjà posée par 0037, rappelée en cas de rejeu partiel).
alter table public.alertes drop constraint if exists alertes_module_check;
alter table public.alertes add constraint alertes_module_check check (module in ('ADP', 'GTA', 'RECRUTEMENT', 'FORMATION'));

-- ---------------------------------------------------------------------------------------------------
-- Équipe formation : nouveau rôle BUDGET (lecture budgétaire et analyses, équipe paie). La comptabilité
-- (service COMPTA) a la même lecture, sans inscription dans cette table (EB Lot 2, point 5).
-- ---------------------------------------------------------------------------------------------------
alter table public.formation_equipe drop constraint if exists formation_equipe_role_check;
alter table public.formation_equipe add constraint formation_equipe_role_check
  check (role in ('RESPONSABLE', 'GESTIONNAIRE', 'PARAMETRAGE', 'BUDGET'));
insert into public.formation_equipe (id_collaborateur, role)
select 1002, 'BUDGET' where exists (select 1 from public.collaborateurs where id_collaborateur = 1002)
on conflict (id_collaborateur) do nothing;

-- ---------------------------------------------------------------------------------------------------
-- Paramètres « À VALIDER » des Lots 2 et 3.
-- ---------------------------------------------------------------------------------------------------
insert into public.formation_parametres (cle, valeur, description) values
  ('budget_defaut', '100000', 'Lot 2, F2-20. Enveloppe annuelle initiale par équipe (service), en euros. Repère de cadrage Leonida : 1 % de la masse salariale annuelle, soit environ 5 000 € par équipe.'),
  ('budget_seuil_alerte', '80', 'Lot 2, F2-22. Pourcentage de l''enveloppe déclenchant le message d''attention.'),
  ('budget_report_solde', 'true', 'Lot 2, point 3. Le solde positif non consommé d''une année s''ajoute à l''enveloppe de l''année suivante ; un dépassement n''est jamais reporté.'),
  ('budget_services_lecture', '["COMPTA"]', 'Lot 2, F2-26. Services ayant la lecture du budget détaillé de toutes les équipes (équipe comptable).'),
  ('rappel_debut_jours', '3', 'Lot 2, F2-19. Jours avant le début d''une formation pour le rappel au salarié.'),
  ('seuil_effectif_min', '5', 'Lot 3, RG-05. Effectif minimal sous lequel une analyse agrégée est masquée.'),
  ('seuil_dependance', '2', 'Lot 3, F3-41. Dépendance : la compétence a au moins 1 expert mais moins que ce seuil (risque de perte de savoir). Sans aucun expert, elle passe en vigilance.'),
  ('seuil_vigilance', '3', 'Lot 3, F3-40. Une compétence notée chez moins de N salariés à 6 ou plus est « peu couverte ».')
on conflict (cle) do nothing;

update public.formation_parametres set description = 'Lot 3, F3-41. Dépendance : la compétence a au moins 1 expert mais moins que ce seuil (risque de perte de savoir). Sans aucun expert, elle passe en vigilance.'
 where cle = 'seuil_dependance';

-- ---------------------------------------------------------------------------------------------------
-- Lot 3 : familles et référentiel administrable.
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.formation_familles (
  libelle text primary key check (char_length(libelle) between 2 and 80),
  ordre   integer not null default 0,
  actif   boolean not null default true
);
insert into public.formation_familles (libelle, ordre)
select famille, row_number() over (order by famille) from (select distinct famille from public.formation_competences) f
on conflict (libelle) do nothing;

alter table public.formation_competences add column if not exists definition text not null default '' check (char_length(definition) <= 1000);
alter table public.formation_competences add column if not exists actif boolean not null default true;
alter table public.formation_competences add column if not exists fusionnee_dans text;
alter table public.formation_competences add column if not exists modifiee_le timestamptz not null default now();
alter table public.formation_competences drop constraint if exists formation_competences_famille_fk;
alter table public.formation_competences add constraint formation_competences_famille_fk
  foreign key (famille) references public.formation_familles (libelle) on update cascade;

-- Notes officielles (validées) : la table du Lot 1 est enrichie, jamais remplacée.
alter table public.formation_niveaux drop constraint if exists formation_niveaux_source_check;
alter table public.formation_niveaux add constraint formation_niveaux_source_check check (source in (
  'AUTO_EVALUATION', 'MANAGER', 'FORMATION', 'EVALUATION', 'REPRISE_DEMO', 'ENTRETIEN_ANNUEL', 'ENTRETIEN_PRO', 'CORRECTION', 'AJOUT', 'RETOUR_ARRIERE'));
alter table public.formation_niveaux add column if not exists motif text;
alter table public.formation_niveaux add column if not exists id_auteur integer references public.collaborateurs (id_collaborateur);

-- Propositions de notes (circuit F3-14) : la note officielle reste en vigueur tant que la proposition n'est pas validée.
create table if not exists public.formation_notes_demandes (
  id                 bigint generated always as identity primary key,
  id_collaborateur   integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  competence         text not null references public.formation_competences (competence) on update cascade,
  ancienne           smallint check (ancienne between 1 and 10),
  nouvelle           smallint not null check (nouvelle between 1 and 10),
  source             text not null check (source in ('ENTRETIEN_ANNUEL', 'ENTRETIEN_PRO', 'FORMATION', 'CORRECTION', 'AJOUT')),
  motif              text not null check (char_length(motif) between 3 and 500),
  commentaire        text check (char_length(commentaire) <= 1000),
  statut             text not null check (statut in ('EN_ATTENTE_MANAGER', 'EN_ATTENTE_RH', 'VALIDEE', 'REFUSEE', 'A_COMPLETER', 'ANNULEE')),
  id_auteur          integer not null references public.collaborateurs (id_collaborateur),
  -- Premier valideur désigné (manager du salarié, ou N+1 si le salarié est le manager auteur) ; null = RH seuls.
  id_valideur_manager integer references public.collaborateurs (id_collaborateur),
  valide_manager_par integer references public.collaborateurs (id_collaborateur),
  valide_manager_le  timestamptz,
  valide_rh_par      integer references public.collaborateurs (id_collaborateur),
  valide_rh_le       timestamptz,
  commentaire_validation text check (char_length(commentaire_validation) <= 1000),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists formation_notes_demandes_statut_idx on public.formation_notes_demandes (statut);
create unique index if not exists formation_notes_demandes_unique_idx on public.formation_notes_demandes (id_collaborateur, competence)
  where statut in ('EN_ATTENTE_MANAGER', 'EN_ATTENTE_RH', 'A_COMPLETER');

-- Historique des notes officielles (courbe d'évolution, comparaison de dates, retour arrière F3-17).
create table if not exists public.formation_notes_historique (
  id               bigint generated always as identity primary key,
  id_collaborateur integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  competence       text not null,
  ancienne         smallint,
  nouvelle         smallint check (nouvelle between 1 and 10),
  source           text not null,
  motif            text,
  id_auteur        integer references public.collaborateurs (id_collaborateur),
  valideurs        text,
  id_demande       bigint references public.formation_notes_demandes (id) on delete set null,
  date_effet       timestamptz not null default now()
);
create index if not exists formation_notes_historique_idx on public.formation_notes_historique (id_collaborateur, competence, date_effet);

-- Notes de démonstration (une seule fois) : chaque compétence clé de chaque salarié reçoit une note validée
-- déterministe, pour que la cartographie, le radar et les analyses soient lisibles. À remplacer par les entretiens.
do $$
begin
  if (select count(*) from public.formation_niveaux) <= 5 then
    insert into public.formation_niveaux (id_collaborateur, competence, niveau, valide, source, valide_le, motif)
    select c.id_collaborateur, x,
           least(10, greatest(1, 2 + abs(hashtext(c.id_collaborateur::text || x)) % 7
             + case when extract(year from age(now(), c.date_embauche)) >= 8 then 1 else 0 end
             + case when abs(hashtext(x || c.id_collaborateur::text)) % 11 = 0 then 2 else 0 end)),
           true, 'REPRISE_DEMO', now() - interval '200 days', 'Reprise de démonstration (Lot 3)'
      from public.collaborateurs c, unnest(c.competences_cles) x
     where exists (select 1 from public.formation_competences k where k.competence = x)
    on conflict (id_collaborateur, competence) do nothing;
    insert into public.formation_notes_historique (id_collaborateur, competence, ancienne, nouvelle, source, motif, date_effet)
    select id_collaborateur, competence, null, niveau, source, coalesce(motif, 'Reprise'), coalesce(valide_le, now())
      from public.formation_niveaux;
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------------
-- Lot 2 : besoins de formation (F2-01 à F2-09).
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.formation_besoins (
  id                  bigint generated always as identity primary key,
  reference           text not null unique,
  source              text not null check (source in ('MANAGER', 'INSCRIPTION', 'RH', 'ENTRETIEN')),
  statut              text not null default 'BROUILLON'
                      check (statut in ('BROUILLON', 'SOUMIS', 'VALIDE_MANAGER', 'ACCEPTE', 'A_COMPLETER', 'REFUSE', 'ANNULE')),
  id_demandeur        integer not null references public.collaborateurs (id_collaborateur),
  id_formation        bigint references public.formation_formations (id),
  id_session          bigint references public.formation_sessions (id),
  intitule_libre      text check (char_length(intitule_libre) <= 150),
  competence          text references public.formation_competences (competence) on update cascade,
  motif               text not null check (motif in ('MONTEE_COMPETENCE', 'NOUVEL_OUTIL', 'OBLIGATION', 'EVOLUTION_POSTE', 'SUITE_ENTRETIEN', 'AUTRE')),
  priorite            text not null default 'NORMALE' check (priorite in ('FAIBLE', 'NORMALE', 'HAUTE', 'CRITIQUE')),
  periode             text check (char_length(periode) <= 60),
  justification       text not null default '' check (char_length(justification) <= 2000),
  cout_estime         numeric(10, 2) check (cout_estime >= 0),
  -- Premier valideur désigné (RG-01) : manager des bénéficiaires, N+1 pour un manager qui se désigne, null = RH seuls (DG).
  id_valideur_manager integer references public.collaborateurs (id_collaborateur),
  complement_etape    text check (complement_etape in ('MANAGER', 'RH')),
  commentaire_manager text check (char_length(commentaire_manager) <= 2000),
  commentaire_rh      text check (char_length(commentaire_rh) <= 2000),
  -- Dépassement d'enveloppe accepté en urgence, à régler par un autre financement (point 4).
  hors_enveloppe      boolean not null default false,
  id_charge           integer references public.collaborateurs (id_collaborateur),
  soumis_le           timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint formation_besoin_objet_ck check (id_formation is not null or intitule_libre is not null)
);
create index if not exists formation_besoins_statut_idx on public.formation_besoins (statut);

create table if not exists public.formation_besoins_beneficiaires (
  id_besoin        bigint not null references public.formation_besoins (id) on delete cascade,
  id_collaborateur integer not null references public.collaborateurs (id_collaborateur),
  primary key (id_besoin, id_collaborateur)
);
create index if not exists formation_besoins_benef_idx on public.formation_besoins_beneficiaires (id_collaborateur);

-- ---------------------------------------------------------------------------------------------------
-- Lot 2 : réalisations (une par participant), états datés (F2-10 à F2-19), imputation budgétaire.
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.formation_realisations (
  id                  bigint generated always as identity primary key,
  id_besoin           bigint references public.formation_besoins (id) on delete set null,
  id_collaborateur    integer not null references public.collaborateurs (id_collaborateur),
  id_formation        bigint references public.formation_formations (id),
  intitule            text not null check (char_length(intitule) between 1 and 150),
  id_session          bigint references public.formation_sessions (id),
  statut              text not null default 'A_PLANIFIER'
                      check (statut in ('A_PLANIFIER', 'PLANIFIE', 'EN_COURS', 'TERMINE', 'ANNULE', 'REPORTE')),
  liste_attente       boolean not null default false,
  -- Équipe budgétaire (service) figée à la création, pour l'imputation de l'enveloppe.
  code_service        text not null,
  annee_budget        integer,
  cout_prevu          numeric(10, 2) check (cout_prevu >= 0),
  cout_reel           numeric(10, 2) check (cout_reel >= 0),
  hors_enveloppe      boolean not null default false,
  date_debut          date,
  date_fin_prevue     date,
  planifie_le         timestamptz,
  debut_le            timestamptz,
  termine_le          timestamptz,
  annule_le           timestamptz,
  motif_arret         text check (char_length(motif_arret) <= 500),
  presence            text check (presence in ('PRESENT', 'PARTIEL', 'ABSENT')),
  resultat            text check (char_length(resultat) <= 500),
  certification_obtenue boolean,
  id_charge           integer references public.collaborateurs (id_collaborateur),
  rappel_debut_le     timestamptz,
  rappel_fin_le       timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists formation_realisations_collab_idx on public.formation_realisations (id_collaborateur);
create index if not exists formation_realisations_session_idx on public.formation_realisations (id_session);
create index if not exists formation_realisations_budget_idx on public.formation_realisations (code_service, annee_budget);

-- Justificatif de clôture (attestation) : un support peut aussi être rattaché à une réalisation.
alter table public.formation_supports add column if not exists id_realisation bigint references public.formation_realisations (id) on delete cascade;
alter table public.formation_supports drop constraint if exists formation_support_objet_ck;
alter table public.formation_supports add constraint formation_support_objet_ck check (num_nonnulls(id_proposition, id_formation, id_realisation) = 1);

-- Enveloppes annuelles par équipe (F2-20).
create table if not exists public.formation_budgets (
  code_service text not null,
  annee        integer not null check (annee between 2020 and 2100),
  montant      numeric(12, 2) not null check (montant >= 0),
  modifie_par  integer references public.collaborateurs (id_collaborateur),
  modifie_le   timestamptz not null default now(),
  primary key (code_service, annee)
);
insert into public.formation_budgets (code_service, annee, montant)
select s.code_service, a.annee, 100000
  from (select distinct code_service from public.collaborateurs where code_service is not null) s,
       (values (extract(year from now())::int), (extract(year from now())::int + 1)) a (annee)
on conflict (code_service, annee) do nothing;

-- Historique : nouveaux objets tracés.
-- Même liste que la migration 0051, pour que rejouer ce fichier reste possible (nouvel objet : compléter 0049, 0050 et 0051).
alter table public.formation_historique drop constraint if exists formation_historique_objet_check;
alter table public.formation_historique add constraint formation_historique_objet_check check (objet in (
  'FORMATION', 'SESSION', 'PROPOSITION', 'LISTE', 'INSCRIPTION', 'EXPORT', 'BESOIN', 'REALISATION', 'BUDGET', 'NOTE', 'COMPETENCE', 'FAMILLE',
  'CONSULTATION', 'PARAMETRE', 'ATTENDU'));

-- Lien Lot 1 → Lot 2 : chaque demande d’inscription porte le besoin qu’elle a créé (statuts synchronisés).
alter table public.formation_demandes_inscription add column if not exists id_besoin bigint references public.formation_besoins (id) on delete set null;

-- Les demandes d'inscription du Lot 1 deviennent des besoins (source INSCRIPTION) ; reprise des éventuelles lignes.
-- Une demande déjà reliée à un besoin (créée par l'application depuis le Lot 2) n'est jamais reprise, même en cas de rejeu.
do $$
declare d record; b bigint; n integer := 0;
begin
  for d in select * from public.formation_demandes_inscription i
            where i.statut = 'TRANSMISE' and i.id_besoin is null and not exists (select 1 from public.formation_besoins x where x.reference = 'BES-REPRISE-' || i.id)
  loop
    insert into public.formation_besoins (reference, source, statut, id_demandeur, id_formation, id_session, motif, justification, soumis_le, id_valideur_manager)
    values ('BES-REPRISE-' || d.id, 'INSCRIPTION', 'SOUMIS', d.id_collaborateur, d.id_formation, d.id_session, 'MONTEE_COMPETENCE',
            coalesce(d.commentaire, ''), d.created_at, (select id_manager from public.collaborateurs where id_collaborateur = d.id_collaborateur))
    returning id into b;
    insert into public.formation_besoins_beneficiaires values (b, d.id_collaborateur);
    update public.formation_demandes_inscription set id_besoin = b where id = d.id;
    n := n + 1;
  end loop;
end $$;

do $$
declare t text;
begin
  foreach t in array array['formation_familles', 'formation_notes_demandes', 'formation_notes_historique', 'formation_besoins',
    'formation_besoins_beneficiaires', 'formation_realisations', 'formation_budgets']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
