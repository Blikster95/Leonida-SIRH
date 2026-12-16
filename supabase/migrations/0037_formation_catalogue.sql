-- Formation, Lot 1 : Catalogue Formation (EB Lot 1 v0.1 du 15/12/2026, EB Module Formation).
--   Catalogue (formations, sessions, listes paramétrables, souhaits, historique), modules e-learning proposés
--   par les salariés experts (propositions, circuit manager puis RH, supports), et fondations des lots suivants :
--     - Lot 2 (Besoins et suivi) : demandes d'inscription transmises, traitées plus tard ;
--     - Lot 3 (Référentiel de compétences) : familles des 63 compétences et niveaux sur 10.
-- Rejouable : `npm run db:migrate` rejoue tous les fichiers (create if not exists, on conflict do nothing).
-- Toutes les tables métier sont reliées à la table centrale par `public.collaborateurs (id_collaborateur)`.

-- ---------------------------------------------------------------------------------------------------
-- Centre de notifications : nouvelle origine « FORMATION » (src/core/alertes/types.ts).
-- ---------------------------------------------------------------------------------------------------
alter table public.alertes drop constraint if exists alertes_module_check;
alter table public.alertes add constraint alertes_module_check check (module in ('ADP', 'GTA', 'RECRUTEMENT', 'FORMATION'));

-- ---------------------------------------------------------------------------------------------------
-- Équipe formation (À VALIDER n° 6 : les RH actuels ou un rôle distinct).
--   RESPONSABLE : pilote, valide, publie, reçoit les escalades ; GESTIONNAIRE : gère le catalogue et valide ;
--   PARAMETRAGE : paramètre les listes et règles (RRH, chargé SIRH), sans valider les propositions.
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.formation_equipe (
  id_collaborateur integer primary key references public.collaborateurs (id_collaborateur),
  role             text not null check (role in ('RESPONSABLE', 'GESTIONNAIRE', 'PARAMETRAGE')),
  ajoute_le        timestamptz not null default now()
);
insert into public.formation_equipe (id_collaborateur, role)
select v.id, v.role
  from (values (1012, 'RESPONSABLE'), (1003, 'GESTIONNAIRE'), (1001, 'GESTIONNAIRE'), (1006, 'GESTIONNAIRE'),
               (1007, 'GESTIONNAIRE'), (1011, 'PARAMETRAGE')) as v (id, role)
 where exists (select 1 from public.collaborateurs c where c.id_collaborateur = v.id)
on conflict (id_collaborateur) do nothing;

-- ---------------------------------------------------------------------------------------------------
-- Paramètres « À VALIDER » (modifiables en SQL ; valeur absente ou mal formée : défaut sûr côté code).
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.formation_parametres (
  cle         text primary key,
  valeur      jsonb not null,
  description text not null default ''
);
insert into public.formation_parametres (cle, valeur, description) values
  ('palier_expert', '9', 'À VALIDER n° 1. Niveau (sur 10) à partir duquel un salarié peut proposer un module e-learning.'),
  ('max_propositions_simultanees', '2', 'À VALIDER n° 3 (RG-08). Propositions en cours (hors brouillon, publiée, refusée, retirée) par salarié.'),
  ('delai_validation_jours', '5', 'À VALIDER n° 3 (F1-26). Jours ouvrés avant relance du valideur et escalade au responsable formation.'),
  ('proposition_maintenue_si_niveau_baisse', 'true', 'À VALIDER (RG-03). true : une proposition déjà envoyée reste valable si le niveau passe sous le palier.'),
  ('couts_visibles_managers', 'true', 'À VALIDER n° 7. Les managers pilotent le budget de leur équipe (précisions métier) : coûts visibles.'),
  ('controle_contenu_manager', 'false', 'À VALIDER n° 2 (F1-29). true : le manager est aussi informé à chaque livraison de contenu pour avis.'),
  ('retention_historique_mois', '60', 'À VALIDER n° 10. Durée de conservation de l''historique des formations (DPO).'),
  ('pj_taille_max_ko', '900', 'Taille cumulée des supports envoyés en une fois (limite technique des actions serveur : 1 Mo).'),
  ('pj_formats', '["PDF", "DOCX", "PPTX", "XLSX", "PNG", "JPG"]', 'Formats des supports (vérifiés sur le contenu réel). Vidéo : hors limite technique actuelle, À VALIDER n° 5.')
on conflict (cle) do nothing;

-- ---------------------------------------------------------------------------------------------------
-- Listes paramétrables par les RH (F1-12) : thèmes, organismes, langues, motifs d'annulation.
-- Les modalités (présentiel, à distance en direct, e-learning, mixte) sont des codes fixes, chacun avec son icône.
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.formation_listes (
  id      bigint generated always as identity primary key,
  type    text not null check (type in ('THEME', 'ORGANISME', 'LANGUE', 'MOTIF_ANNULATION')),
  libelle text not null check (char_length(libelle) between 1 and 120),
  actif   boolean not null default true,
  ordre   integer not null default 0,
  unique (type, libelle)
);
insert into public.formation_listes (type, libelle, ordre) values
  ('THEME', 'Numérique et IT', 1), ('THEME', 'Ressources humaines', 2), ('THEME', 'Gestion de projet', 3),
  ('THEME', 'Communication', 4), ('THEME', 'Management', 5), ('THEME', 'Commercial et ventes', 6),
  ('THEME', 'Logistique et achats', 7), ('THEME', 'Juridique et réglementation', 8), ('THEME', 'Finance et comptabilité', 9),
  ('THEME', 'Santé, sécurité et obligations réglementaires', 10), ('THEME', 'Langues', 11),
  ('ORGANISME', 'Leonida (interne)', 1), ('ORGANISME', 'Cegos', 2), ('ORGANISME', 'Demos', 3), ('ORGANISME', 'AFPA', 4),
  ('ORGANISME', 'OpenClassrooms', 5), ('ORGANISME', 'Wall Street English', 6), ('ORGANISME', 'APAVE', 7),
  ('LANGUE', 'Français', 1), ('LANGUE', 'Anglais', 2), ('LANGUE', 'Espagnol', 3), ('LANGUE', 'Allemand', 4),
  ('MOTIF_ANNULATION', 'Nombre de participants insuffisant', 1), ('MOTIF_ANNULATION', 'Formateur indisponible', 2),
  ('MOTIF_ANNULATION', 'Organisme défaillant', 3), ('MOTIF_ANNULATION', 'Report à une date ultérieure', 4),
  ('MOTIF_ANNULATION', 'Autre', 5)
on conflict (type, libelle) do nothing;

-- ---------------------------------------------------------------------------------------------------
-- Lot 3 (fondations) : familles des compétences et niveaux sur 10.
--   Les 63 compétences restent celles de `collaborateurs.competences_cles` ; seule la famille est ajoutée ici
--   (rattachement proposé, À VALIDER n° 9). Les niveaux seront alimentés par le Lot 3 (entretiens annuels,
--   validation manager puis RH) ; quelques niveaux de démonstration permettent de tester le parcours expert.
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.formation_competences (
  competence text primary key check (char_length(competence) between 1 and 80),
  famille    text not null check (char_length(famille) between 1 and 80)
);
insert into public.formation_competences (competence, famille)
select v.c, v.f from (values
  ('AWS', 'Numérique et IT'), ('Azure', 'Numérique et IT'), ('Cybersécurité', 'Numérique et IT'), ('DevOps', 'Numérique et IT'),
  ('Docker', 'Numérique et IT'), ('Java', 'Numérique et IT'), ('Linux', 'Numérique et IT'), ('Node.js', 'Numérique et IT'),
  ('PostgreSQL', 'Numérique et IT'), ('Python', 'Numérique et IT'), ('React', 'Numérique et IT'), ('Analyse de données', 'Numérique et IT'),
  ('ERP', 'Numérique et IT'), ('SAP', 'Numérique et IT'),
  ('Excel', 'Bureautique et outils'), ('PowerPoint', 'Bureautique et outils'), ('Adobe Suite', 'Bureautique et outils'), ('Canva', 'Bureautique et outils'),
  ('Formation', 'Ressources humaines'), ('Gestion admin RH', 'Ressources humaines'), ('GPEC', 'Ressources humaines'), ('Paie', 'Ressources humaines'),
  ('Recrutement', 'Ressources humaines'), ('SIRH', 'Ressources humaines'), ('Sourcing', 'Ressources humaines'),
  ('Agile', 'Gestion de projet'), ('Gestion de projet', 'Gestion de projet'), ('Scrum', 'Gestion de projet'),
  ('Communication', 'Communication et marketing'), ('Google Ads', 'Communication et marketing'), ('Inbound Marketing', 'Communication et marketing'),
  ('Réseaux sociaux', 'Communication et marketing'), ('SEO', 'Communication et marketing'),
  ('Management', 'Management'), ('Stratégie', 'Management'),
  ('CRM', 'Commercial et ventes'), ('Gestion de comptes', 'Commercial et ventes'), ('Négociation', 'Commercial et ventes'),
  ('Prospection', 'Commercial et ventes'), ('Salesforce', 'Commercial et ventes'),
  ('Gestion des stocks', 'Logistique et achats'), ('Gestion fournisseurs', 'Logistique et achats'), ('Logistique', 'Logistique et achats'),
  ('Supply Chain', 'Logistique et achats'), ('Transport', 'Logistique et achats'), ('WMS', 'Logistique et achats'),
  ('Droit des affaires', 'Juridique et réglementation'), ('Droit des contrats', 'Juridique et réglementation'), ('Droit social', 'Juridique et réglementation'),
  ('Rédaction juridique', 'Juridique et réglementation'), ('RGPD', 'Juridique et réglementation'),
  ('Analyse des coûts', 'Finance et comptabilité'), ('Audit', 'Finance et comptabilité'), ('Comptabilité générale', 'Finance et comptabilité'),
  ('Contrôle de gestion', 'Finance et comptabilité'), ('Fiscalité', 'Finance et comptabilité'), ('IFRS', 'Finance et comptabilité'),
  ('Sage', 'Finance et comptabilité'), ('Trésorerie', 'Finance et comptabilité'),
  ('CACES', 'Santé, sécurité et obligations réglementaires'), ('SST', 'Santé, sécurité et obligations réglementaires'),
  ('Anglais', 'Langues'), ('Anglais juridique', 'Langues')
) as v (c, f)
on conflict (competence) do nothing;
-- Toute compétence de la base absente de la liste ci-dessus est rattachée à « À classer ».
insert into public.formation_competences (competence, famille)
select distinct x, 'À classer' from public.collaborateurs, unnest(competences_cles) x
on conflict (competence) do nothing;

create table if not exists public.formation_niveaux (
  id_collaborateur integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  competence       text not null references public.formation_competences (competence) on update cascade,
  niveau           smallint not null check (niveau between 1 and 10),
  -- Seul un niveau validé (manager puis RH, Lot 3) ouvre le droit de proposer un e-learning (RG-03).
  valide           boolean not null default false,
  source           text not null check (source in ('AUTO_EVALUATION', 'MANAGER', 'FORMATION', 'EVALUATION', 'REPRISE_DEMO')),
  valide_le        timestamptz,
  primary key (id_collaborateur, competence)
);
-- Démonstration (à remplacer par le Lot 3) : Pierre BLANC expert en prospection, Maxime DURAND expert en droit social.
insert into public.formation_niveaux (id_collaborateur, competence, niveau, valide, source, valide_le)
select v.id, v.c, v.n, true, 'REPRISE_DEMO', now()
  from (values (1044, 'Prospection', 9), (1044, 'CRM', 6), (1043, 'Management', 7), (1012, 'Droit social', 9), (1001, 'SIRH', 8)) as v (id, c, n)
 where exists (select 1 from public.collaborateurs c where c.id_collaborateur = v.id)
   and exists (select 1 from public.formation_competences k where k.competence = v.c)
on conflict (id_collaborateur, competence) do nothing;

-- ---------------------------------------------------------------------------------------------------
-- Formations du catalogue (F1-02, F1-06, F1-10, § 2.3).
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.formation_formations (
  id                   bigint generated always as identity primary key,
  reference            text not null unique,
  intitule             text not null check (char_length(intitule) between 3 and 150),
  id_theme             bigint references public.formation_listes (id),
  certifiante          boolean not null default false,
  certif_intitule      text check (char_length(certif_intitule) <= 150),
  certif_organisme     text check (char_length(certif_organisme) <= 120),
  certif_validite_mois integer check (certif_validite_mois between 1 and 240),
  origine              text not null default 'EXTERNE' check (origine in ('INTERNE', 'EXTERNE')),
  modalite             text not null default 'PRESENTIEL' check (modalite in ('PRESENTIEL', 'DISTANCIEL', 'ELEARNING', 'MIXTE')),
  id_langue            bigint references public.formation_listes (id),
  duree_heures         numeric(6, 2) check (duree_heures > 0 and duree_heures <= 999),
  description          text not null default '' check (char_length(description) <= 4000),
  public_cible         text not null default '' check (char_length(public_cible) <= 1000),
  prerequis            text not null default '' check (char_length(prerequis) <= 1000),
  competences          text[] not null default '{}',
  niveau_cible         smallint check (niveau_cible between 1 and 10),
  id_organisme         bigint references public.formation_listes (id),
  formateur            text check (char_length(formateur) <= 120),
  -- E-learning interne issu d'une proposition d'expert (badge « Module interne », F1-30).
  module_interne       boolean not null default false,
  id_auteur            integer references public.collaborateurs (id_collaborateur),
  cout_participant     numeric(10, 2) check (cout_participant >= 0),
  -- F1-13 (À VALIDER n° 7) : vide = toute l'entreprise (règle confirmée : catalogue ouvert à tous).
  services_cibles      text[] not null default '{}',
  contrats_cibles      text[] not null default '{}',
  statut               text not null default 'BROUILLON' check (statut in ('BROUILLON', 'PUBLIEE', 'SUSPENDUE', 'ARCHIVEE')),
  version              integer not null default 1,
  publiee_le           timestamptz,
  created_by           integer references public.collaborateurs (id_collaborateur),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint formation_certif_ck check (not certifiante or (certif_intitule is not null and certif_organisme is not null))
);
create index if not exists formation_formations_statut_idx on public.formation_formations (statut);

-- Sessions (F1-11) : l'état Ouverte / Complète / Terminée se calcule ; seule l'annulation est enregistrée.
create table if not exists public.formation_sessions (
  id                    bigint generated always as identity primary key,
  id_formation          bigint not null references public.formation_formations (id) on delete cascade,
  date_debut            date not null,
  date_fin              date not null,
  lieu                  text check (char_length(lieu) <= 150),
  lien                  text check (char_length(lien) <= 300),
  places                integer not null check (places between 1 and 500),
  cloture_inscriptions  date,
  annulee               boolean not null default false,
  id_motif_annulation   bigint references public.formation_listes (id),
  motif_annulation      text check (char_length(motif_annulation) <= 500),
  created_at            timestamptz not null default now(),
  constraint formation_session_dates_ck check (date_fin >= date_debut),
  constraint formation_session_annulation_ck check (not annulee or id_motif_annulation is not null)
);
create index if not exists formation_sessions_formation_idx on public.formation_sessions (id_formation);

-- Lot 2 (fondations) : la demande d'inscription devient un besoin de formation (RG-07).
create table if not exists public.formation_demandes_inscription (
  id               bigint generated always as identity primary key,
  id_collaborateur integer not null references public.collaborateurs (id_collaborateur),
  id_formation     bigint not null references public.formation_formations (id),
  id_session       bigint references public.formation_sessions (id),
  -- TRANSMISE : en attente du traitement du Lot 2 ; les autres statuts seront posés par le Lot 2.
  statut           text not null default 'TRANSMISE'
                   check (statut in ('TRANSMISE', 'VALIDEE_MANAGER', 'ACCEPTEE', 'REFUSEE', 'ANNULEE')),
  commentaire      text check (char_length(commentaire) <= 1000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create unique index if not exists formation_demande_unique_idx
  on public.formation_demandes_inscription (id_collaborateur, id_formation, coalesce(id_session, 0))
  where statut not in ('ANNULEE', 'REFUSEE');

-- Souhaits (F1-09).
create table if not exists public.formation_souhaits (
  id_collaborateur integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  id_formation     bigint not null references public.formation_formations (id) on delete cascade,
  ajoute_le        timestamptz not null default now(),
  primary key (id_collaborateur, id_formation)
);

-- ---------------------------------------------------------------------------------------------------
-- Propositions de modules e-learning (F1-20 à F1-32, § 3.1, § 3.2).
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.formation_propositions (
  id                   bigint generated always as identity primary key,
  reference            text not null unique,
  id_auteur            integer not null references public.collaborateurs (id_collaborateur),
  competence           text not null references public.formation_competences (competence) on update cascade,
  niveau_atteste       smallint not null check (niveau_atteste between 1 and 10),
  titre                text not null check (char_length(titre) between 3 and 150),
  objectifs            text not null default '' check (char_length(objectifs) <= 3000),
  public_cible         text not null default '' check (char_length(public_cible) <= 1000),
  prerequis            text not null default '' check (char_length(prerequis) <= 1000),
  duree_minutes        integer check (duree_minutes between 5 and 6000),
  format               text check (format in ('VIDEO', 'DOCUMENT', 'PRESENTATION', 'QUIZ', 'MIXTE')),
  plan                 text not null default '' check (char_length(plan) <= 4000),
  temps_prepa_estime   numeric(6, 2) check (temps_prepa_estime > 0 and temps_prepa_estime <= 500),
  temps_prepa_consomme numeric(6, 2) check (temps_prepa_consomme >= 0 and temps_prepa_consomme <= 500),
  evaluation           text not null default '' check (char_length(evaluation) <= 3000),
  date_cible           date,
  statut               text not null default 'BROUILLON' check (statut in (
                         'BROUILLON', 'SOUMISE', 'VALIDEE_MANAGER', 'EN_REALISATION', 'CONTENU_LIVRE', 'PUBLIEE',
                         'A_COMPLETER', 'REFUSEE', 'CONTENU_A_CORRIGER', 'RETIREE')),
  -- Étape à laquelle un complément a été demandé (pour reprendre le circuit au bon endroit).
  complement_etape     text check (complement_etape in ('MANAGER', 'RH')),
  -- Premier valideur (RG-04) : manager direct présent, sinon équipe formation (null).
  id_valideur_manager  integer references public.collaborateurs (id_collaborateur),
  commentaire_manager  text check (char_length(commentaire_manager) <= 2000),
  commentaire_rh       text check (char_length(commentaire_rh) <= 2000),
  id_formation         bigint references public.formation_formations (id),
  soumise_le           timestamptz,
  derniere_action_le   timestamptz not null default now(),
  relance_le           timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index if not exists formation_propositions_auteur_idx on public.formation_propositions (id_auteur);
create index if not exists formation_propositions_statut_idx on public.formation_propositions (statut);
alter table public.formation_formations drop constraint if exists formation_formations_proposition_fk;
alter table public.formation_formations add column if not exists id_proposition bigint;
alter table public.formation_formations add constraint formation_formations_proposition_fk
  foreign key (id_proposition) references public.formation_propositions (id);

-- Supports d'une proposition (production) ou d'une formation (contenu lisible dans le SIRH).
create table if not exists public.formation_supports (
  id             bigint generated always as identity primary key,
  id_proposition bigint references public.formation_propositions (id) on delete cascade,
  id_formation   bigint references public.formation_formations (id) on delete cascade,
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
  ajoute_le      timestamptz not null default now(),
  constraint formation_support_objet_ck check (num_nonnulls(id_proposition, id_formation) = 1)
);
create index if not exists formation_supports_proposition_idx on public.formation_supports (id_proposition) where id_proposition is not null;
create index if not exists formation_supports_formation_idx on public.formation_supports (id_formation) where id_formation is not null;

-- ---------------------------------------------------------------------------------------------------
-- Historique de toutes les actions clés (auteur, date, ancienne et nouvelle valeur, commentaire).
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.formation_historique (
  id        bigint generated always as identity primary key,
  objet     text not null check (objet in ('FORMATION', 'SESSION', 'PROPOSITION', 'LISTE', 'INSCRIPTION', 'EXPORT')),
  id_objet  bigint not null,
  action    text not null,
  id_auteur integer references public.collaborateurs (id_collaborateur),
  ancienne  text,
  nouvelle  text,
  commentaire text,
  cree_le   timestamptz not null default now()
);
create index if not exists formation_historique_objet_idx on public.formation_historique (objet, id_objet);

-- Données personnelles : accès uniquement par le serveur de l'application (comme les autres modules).
do $$
declare t text;
begin
  foreach t in array array['formation_equipe', 'formation_parametres', 'formation_listes', 'formation_competences',
    'formation_niveaux', 'formation_formations', 'formation_sessions', 'formation_demandes_inscription',
    'formation_souhaits', 'formation_propositions', 'formation_supports', 'formation_historique']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------------
-- Catalogue de démonstration (une seule fois) : formations publiées et sessions à venir.
-- ---------------------------------------------------------------------------------------------------
insert into public.formation_formations
  (reference, intitule, id_theme, certifiante, certif_intitule, certif_organisme, certif_validite_mois, origine, modalite,
   id_langue, duree_heures, description, public_cible, prerequis, competences, niveau_cible, id_organisme, formateur,
   cout_participant, statut, publiee_le)
select v.reference, v.intitule,
       (select id from public.formation_listes where type = 'THEME' and libelle = v.theme),
       v.certifiante, v.ci, v.co, v.cv, v.origine, v.modalite,
       (select id from public.formation_listes where type = 'LANGUE' and libelle = v.langue),
       v.duree, v.description, v.public_cible, v.prerequis, v.competences, v.niveau,
       (select id from public.formation_listes where type = 'ORGANISME' and libelle = v.organisme),
       v.formateur, v.cout, 'PUBLIEE', now()
  from (values
    ('FOR-DEMO-001', 'Piloter un projet avec Scrum', 'Gestion de projet', true, 'Professional Scrum Master I', 'Scrum.org', 36::integer,
     'EXTERNE', 'MIXTE', 'Français', 21.0::numeric,
     'Comprendre le cadre Scrum, animer les cérémonies et piloter un backlog. Préparation à la certification PSM I.',
     'Chefs de projet, product owners, membres d''équipes projet.', 'Aucun.', '{Scrum,Agile,"Gestion de projet"}'::text[], 6::smallint,
     'Cegos', null::text, 1450.00::numeric),
    ('FOR-DEMO-002', 'Excel : tableaux croisés dynamiques et Power Query', 'Numérique et IT', false, null, null, null,
     'EXTERNE', 'DISTANCIEL', 'Français', 7.0,
     'Analyser rapidement des données avec les tableaux croisés dynamiques et automatiser les imports avec Power Query.',
     'Tous les salariés manipulant des données.', 'Connaître les formules de base d''Excel.', '{Excel,"Analyse de données"}', 5,
     'Demos', null, 390.00),
    ('FOR-DEMO-003', 'Sauveteur Secouriste du Travail (SST)', 'Santé, sécurité et obligations réglementaires', true,
     'Certificat SST', 'INRS', 24,
     'EXTERNE', 'PRESENTIEL', 'Français', 14.0,
     'Intervenir efficacement face à une situation d''accident et contribuer à la prévention des risques.',
     'Tous les salariés, en priorité Logistique.', 'Aucun.', '{SST}', 4,
     'APAVE', null, 280.00),
    ('FOR-DEMO-004', 'Anglais professionnel B2', 'Langues', true, 'TOEIC Listening & Reading', 'ETS Global', 24,
     'EXTERNE', 'ELEARNING', 'Anglais', 30.0,
     'Gagner en aisance à l''oral et à l''écrit dans les échanges professionnels, préparation au TOEIC.',
     'Salariés en relation avec des interlocuteurs internationaux.', 'Niveau B1 conseillé.', '{Anglais}', 6,
     'Wall Street English', null, 900.00),
    ('FOR-DEMO-005', 'RGPD : les bons réflexes au quotidien', 'Juridique et réglementation', false, null, null, null,
     'INTERNE', 'PRESENTIEL', 'Français', 3.5,
     'Identifier les données personnelles, appliquer les règles de conservation et réagir en cas de violation de données.',
     'Tous les salariés.', 'Aucun.', '{RGPD}', 3,
     'Leonida (interne)', 'Service Juridique', 0.00),
    ('FOR-DEMO-006', 'Manager une équipe à distance', 'Management', false, null, null, null,
     'EXTERNE', 'DISTANCIEL', 'Français', 10.5,
     'Organiser le travail hybride, maintenir la cohésion et conduire des entretiens à distance.',
     'Managers et futurs managers.', 'Encadrer ou s''apprêter à encadrer une équipe.', '{Management,Communication}', 7,
     'Cegos', null, 980.00)
  ) as v (reference, intitule, theme, certifiante, ci, co, cv, origine, modalite, langue, duree, description, public_cible,
          prerequis, competences, niveau, organisme, formateur, cout)
 where not exists (select 1 from public.formation_formations where reference like 'FOR-DEMO-%')
on conflict (reference) do nothing;

-- Sessions de démonstration, datées à partir d'aujourd'hui (une seule fois par formation).
insert into public.formation_sessions (id_formation, date_debut, date_fin, lieu, lien, places, cloture_inscriptions)
select f.id, current_date + v.debut, current_date + v.debut + v.jours, v.lieu, v.lien, v.places, current_date + v.debut - 7
  from (values
    ('FOR-DEMO-001', 30, 2, 'Paris – Cegos La Défense', null::text, 12),
    ('FOR-DEMO-001', 90, 2, 'Lyon – Cegos Part-Dieu', null, 12),
    ('FOR-DEMO-002', 21, 0, null, 'https://formation.demos.fr/classe-virtuelle', 15),
    ('FOR-DEMO-003', 14, 1, 'Siège Leonida – salle Atlas', null, 10),
    ('FOR-DEMO-004', 10, 60, null, 'https://learn.wallstreetenglish.fr', 20),
    ('FOR-DEMO-005', 7, 0, 'Siège Leonida – salle Orion', null, 25),
    ('FOR-DEMO-006', 45, 1, null, 'https://cegos.fr/classe-virtuelle', 8)
  ) as v (reference, debut, jours, lieu, lien, places)
  join public.formation_formations f on f.reference = v.reference
 where not exists (select 1 from public.formation_sessions s where s.id_formation = f.id);
