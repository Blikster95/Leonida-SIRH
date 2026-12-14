-- Module Recrutement – Lot 1 Cooptation (EB v0.4), avec les socles minimaux du Lot 2 (offres, candidatures).
-- Rejouable : `npm run db:migrate` relance tous les fichiers, d'où les « if not exists » et « on conflict ».
-- Les personnes (salariés) sont lues dans la table centrale `public.collaborateurs`, jamais dupliquées.

-- ---------------------------------------------------------------------------------------------------
-- Paramètres du module (points « À VALIDER » de l'EB). Modifiables uniquement par le profil SIRH, en SQL.
-- Les valeurs par défaut sont reprises dans `src/modules/recrutement/donnees/parametres.ts` si une clé manque.
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.recrutement_parametres (
  cle         text primary key,
  valeur      jsonb not null,
  description text not null,
  updated_at  timestamptz not null default now()
);

insert into public.recrutement_parametres (cle, valeur, description) values
  ('relations', '["Ancien collègue", "Contact professionnel", "Ami ou amie", "Membre de la famille", "Camarade d''études", "Autre"]',
   'Liste normalisée des relations avec la personne cooptée (À VALIDER n° 6).'),
  ('commentaire_obligatoire', 'true',
   'Caractère obligatoire du commentaire du formulaire de cooptation (À VALIDER n° 6). Par défaut : obligatoire, comme l''EB.'),
  ('cv_taille_max_ko', '900',
   'Taille maximale du CV en Ko (À VALIDER n° 6). Plafonnée à 950 Ko par l''application (limite des envois serveur à 1 Mo).'),
  ('cv_formats', '["PDF"]',
   'Formats de CV acceptés parmi PDF et DOCX (À VALIDER n° 6). Par défaut : PDF seul.'),
  ('retention_mois', '24',
   'Durée de conservation des données d''une personne cooptée après le dernier contact, en mois (À VALIDER n° 2, DPO).'),
  ('perimetre_charge', '"GLOBAL"',
   'Périmètre d''un chargé de recrutement : GLOBAL (toutes les offres) ou PORTEFEUILLE (ses offres seulement). Le responsable RH a toujours la vision globale (À VALIDER n° 1).'),
  ('information_coopte',
   '"Votre recommandation sera transmise à l''équipe recrutement de Leonida. La personne recommandée doit avoir été informée et avoir accepté que ses coordonnées soient communiquées. Elle sera contactée par un chargé de recrutement et ses données seront conservées au plus 2 ans après le dernier contact."',
   'Mention d''information affichée dans le formulaire et rappelée à la personne cooptée (À VALIDER n° 2).'),
  ('statuts',
   '{"RECUE": "La recommandation est arrivée à l''équipe recrutement.", "ETUDIEE": "Un chargé de recrutement étudie la recommandation ; elle a été transformée en candidature.", "RETENUE": "La personne recommandée poursuit le processus de recrutement.", "CLOTUREE": "Le recrutement sur cette offre est terminé pour cette recommandation."}',
   'Définition affichée de chaque statut (À VALIDER n° 5). Les codes ne changent pas ; seul le texte est paramétrable.')
on conflict (cle) do nothing;

-- Équipe recrutement : rôle de chaque membre. Un RH_ADMIN absent de cette table est traité comme responsable RH.
-- Un salarié non RH_ADMIN listé ici accède aussi à l'écran production (chargé de recrutement hors profil admin).
create table if not exists public.recrutement_equipe (
  id_collaborateur integer primary key references public.collaborateurs (id_collaborateur) on delete cascade,
  role             text not null check (role in ('RESPONSABLE', 'CHARGE')),
  created_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------------
-- Lot 2 (socle minimal) : offres. Le Lot 2 enrichira cette table sans la remplacer.
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.recrutement_offres (
  id                      bigint generated always as identity primary key,
  reference               text not null unique,
  intitule                text not null check (char_length(intitule) between 3 and 150),
  code_service            text not null,
  lieu                    text not null,
  type_contrat            text not null check (type_contrat in ('CDI', 'CDD', 'Alternance', 'Freelance', 'Stage')),
  missions                text not null default '',
  -- Valeurs du référentiel : compétences présentes dans `collaborateurs.competences_cles` (63 à ce jour).
  competences             text[] not null default '{}',
  statut                  text not null default 'BROUILLON' check (statut in ('BROUILLON', 'PUBLIEE', 'SUSPENDUE', 'CLOTUREE')),
  id_charge_recrutement   integer references public.collaborateurs (id_collaborateur) on delete set null,
  -- Cooptation (Lot 1) : ouverture par les RH, dates facultatives.
  ouverte_cooptation      boolean not null default false,
  cooptation_debut        date,
  cooptation_fin          date,
  cooptation_ouverte_le   timestamptz,
  cooptation_ouverte_par  integer references public.collaborateurs (id_collaborateur) on delete set null,
  -- L1-08 : association future d'une prime de cooptation, sans calcul ni paiement.
  prime_eligible          boolean not null default false,
  prime_montant_prevu     numeric(10, 2) check (prime_montant_prevu is null or prime_montant_prevu >= 0),
  prime_note              text,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  constraint recrutement_offres_dates_ck check (cooptation_fin is null or cooptation_debut is null or cooptation_fin >= cooptation_debut)
);

create index if not exists recrutement_offres_cooptation_idx on public.recrutement_offres (ouverte_cooptation, statut);

-- ---------------------------------------------------------------------------------------------------
-- Lot 2 (socle minimal) : candidatures. Une cooptation transformée en garde le lien et le salarié à l'origine.
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.recrutement_candidatures (
  id                 bigint generated always as identity primary key,
  id_offre           bigint not null references public.recrutement_offres (id),
  nom                text not null,
  prenom             text not null,
  -- En minuscules ; `cle_nom` = prénom + nom sans accents ni casse : base de la détection des doublons.
  email              text not null,
  cle_nom            text not null,
  telephone          text,
  linkedin           text,
  source             text not null default 'DIRECTE' check (source in ('DIRECTE', 'COOPTATION', 'JOBBOARD', 'AUTRE')),
  id_cooptation      bigint unique,
  id_coopteur        integer references public.collaborateurs (id_collaborateur) on delete set null,
  statut             text not null default 'NOUVELLE' check (statut in ('NOUVELLE', 'EN_COURS', 'RECRUTEE', 'REFUSEE')),
  -- Réservé au profil recrutement : jamais lu par l'écran salarié.
  evaluation         text,
  motif_refus        text,
  date_prise_poste   date,
  created_at         timestamptz not null default now(),
  created_by         integer references public.collaborateurs (id_collaborateur) on delete set null
);

create index if not exists recrutement_candidatures_offre_idx on public.recrutement_candidatures (id_offre, email);

-- ---------------------------------------------------------------------------------------------------
-- Lot 1 : cooptations.
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.recrutement_cooptations (
  id                 bigint generated always as identity primary key,
  id_offre           bigint not null references public.recrutement_offres (id),
  id_coopteur        integer not null references public.collaborateurs (id_collaborateur),
  candidat_nom       text not null check (char_length(candidat_nom) between 1 and 80),
  candidat_prenom    text not null check (char_length(candidat_prenom) between 1 and 80),
  candidat_email     text not null check (char_length(candidat_email) between 3 and 254),
  cle_nom            text not null,
  candidat_telephone text,
  candidat_linkedin  text,
  relation           text not null,
  motivation         text not null check (char_length(motivation) between 1 and 2000),
  commentaire        text not null default '' check (char_length(commentaire) <= 2000),
  -- Statut simplifié, visible du salarié à l'origine.
  statut             text not null default 'RECUE' check (statut in ('RECUE', 'ETUDIEE', 'RETENUE', 'CLOTUREE')),
  -- Issue et appréciations : profil recrutement uniquement (jamais montrées au salarié).
  issue              text check (issue in ('RECRUTE', 'NON_RETENU')),
  evaluation         text,
  motif_refus        text,
  id_candidature     bigint unique references public.recrutement_candidatures (id) on delete set null,
  -- L1-G10 : informations utiles à une future prime, figées au dépôt / à l'embauche, sans calcul.
  offre_eligible_prime boolean not null default false,
  date_prise_poste   date,
  -- RGPD : le salarié atteste avoir informé la personne ; conservation calculée depuis le dernier contact.
  information_attestee boolean not null default false,
  dernier_contact_le timestamptz not null default now(),
  anonymisee_le      timestamptz,
  depose_le          timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint recrutement_cooptations_issue_ck check ((statut = 'CLOTUREE') = (issue is not null))
);

create index if not exists recrutement_cooptations_coopteur_idx on public.recrutement_cooptations (id_coopteur, depose_le desc);
create index if not exists recrutement_cooptations_offre_idx on public.recrutement_cooptations (id_offre, candidat_email);

-- Lien inverse candidature -> cooptation (déclaré après la création des deux tables).
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'recrutement_candidatures_cooptation_fk') then
    alter table public.recrutement_candidatures
      add constraint recrutement_candidatures_cooptation_fk
      foreign key (id_cooptation) references public.recrutement_cooptations (id) on delete set null;
  end if;
end $$;

-- CV facultatif, séparé des données de la cooptation (supprimé à l'anonymisation).
create table if not exists public.recrutement_cv (
  id_cooptation bigint primary key references public.recrutement_cooptations (id) on delete cascade,
  nom_fichier   text not null,
  type_mime     text not null check (type_mime in ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  contenu       bytea not null check (octet_length(contenu) between 1 and 972800),
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------------
-- Traçabilité : chaque action importante et chaque consultation sensible (auteur null = système).
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.recrutement_historique (
  id               bigint generated always as identity primary key,
  objet            text not null check (objet in ('OFFRE', 'COOPTATION', 'CANDIDATURE', 'EXPORT')),
  id_objet         bigint,
  action           text not null,
  id_auteur        integer references public.collaborateurs (id_collaborateur) on delete set null,
  ancienne_valeur  text,
  nouvelle_valeur  text,
  commentaire      text,
  cree_le          timestamptz not null default now()
);

create index if not exists recrutement_historique_objet_idx on public.recrutement_historique (objet, id_objet, cree_le desc);

-- ---------------------------------------------------------------------------------------------------
-- L1-G04 : retrait automatique de la cooptation quand l'offre est suspendue ou clôturée, quel que soit
-- l'écran (ou le futur Lot 2) qui change le statut. Tracé comme action système.
-- ---------------------------------------------------------------------------------------------------
create or replace function public.recrutement_retrait_auto() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if new.statut in ('SUSPENDUE', 'CLOTUREE') and new.ouverte_cooptation then
    new.ouverte_cooptation := false;
    insert into public.recrutement_historique (objet, id_objet, action, ancienne_valeur, nouvelle_valeur, commentaire)
    values ('OFFRE', new.id, 'RETRAIT_AUTO_COOPTATION', 'Ouverte à la cooptation', 'Retirée de la cooptation',
            'Offre ' || case new.statut when 'SUSPENDUE' then 'suspendue' else 'clôturée' end);
  end if;
  return new;
end $$;

drop trigger if exists recrutement_offres_retrait_auto on public.recrutement_offres;
create trigger recrutement_offres_retrait_auto before insert or update on public.recrutement_offres
  for each row execute function public.recrutement_retrait_auto();

-- ---------------------------------------------------------------------------------------------------
-- RGPD : anonymise les cooptations sans contact depuis `retention_mois` et supprime leur CV.
-- Appelée par l'écran production ; peut aussi être planifiée (pg_cron) par le profil SIRH.
-- ---------------------------------------------------------------------------------------------------
create or replace function public.recrutement_anonymiser_cooptations() returns integer language plpgsql as $$
declare
  mois integer := coalesce((select (valeur #>> '{}')::integer from public.recrutement_parametres where cle = 'retention_mois'), 24);
  n integer;
begin
  with cibles as (
    select id from public.recrutement_cooptations
     where anonymisee_le is null and dernier_contact_le < now() - make_interval(months => mois)
  ), maj as (
    update public.recrutement_cooptations c
       set candidat_nom = 'Anonymisé', candidat_prenom = 'Anonymisé', candidat_email = 'anonymise-' || c.id || '@invalid',
           cle_nom = 'anonymise-' || c.id, candidat_telephone = null, candidat_linkedin = null,
           motivation = 'Anonymisée', commentaire = '', evaluation = null, motif_refus = null, anonymisee_le = now()
      from cibles where c.id = cibles.id
    returning c.id
  ), cv as (
    delete from public.recrutement_cv where id_cooptation in (select id from maj)
  )
  insert into public.recrutement_historique (objet, id_objet, action, commentaire)
  select 'COOPTATION', id, 'ANONYMISATION_RGPD', 'Durée de conservation de ' || mois || ' mois dépassée' from maj;
  get diagnostics n = row_count;
  return n;
end $$;

-- Tables lues côté serveur uniquement, jamais avec la clé publique.
alter table public.recrutement_parametres enable row level security;
alter table public.recrutement_equipe enable row level security;
alter table public.recrutement_offres enable row level security;
alter table public.recrutement_candidatures enable row level security;
alter table public.recrutement_cooptations enable row level security;
alter table public.recrutement_cv enable row level security;
alter table public.recrutement_historique enable row level security;
revoke all on public.recrutement_parametres, public.recrutement_equipe, public.recrutement_offres,
  public.recrutement_candidatures, public.recrutement_cooptations, public.recrutement_cv,
  public.recrutement_historique from anon, authenticated;
revoke execute on function public.recrutement_anonymiser_cooptations() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------
-- Données de démonstration (une seule fois, par référence) : offres du Lot 2 en attendant son onglet.
-- ---------------------------------------------------------------------------------------------------
-- INSERT ... SELECT ... WHERE NOT EXISTS (et non ON CONFLICT) : PostgreSQL vérifie les contraintes CHECK
-- avant le conflit, donc une offre déjà présente serait refusée par recrutement_offres_demande_ck (0026)
-- lors d'une relance des migrations. Les casts de la 1re ligne typent les colonnes du VALUES.
insert into public.recrutement_offres
  (reference, intitule, code_service, lieu, type_contrat, missions, competences, statut, ouverte_cooptation,
   cooptation_debut, cooptation_fin, cooptation_ouverte_le, prime_eligible, prime_montant_prevu)
select v.*
  from (values
  ('OFF-2026-001', 'Développeur·se full-stack React / Node.js', 'IT', 'Paris', 'CDI',
   'Concevoir et faire évoluer les applications internes du SIRH.
Participer aux rituels agiles de l''équipe produit.
Garantir la qualité du code (revues, tests automatisés).',
   '{React,Node.js,PostgreSQL,Agile}'::text[], 'PUBLIEE', true, null::date, null::date, now(), true, 1500::numeric),
  ('OFF-2026-002', 'Ingénieur·e DevOps', 'IT', 'Lyon', 'CDI',
   'Industrialiser les déploiements et la supervision.
Administrer les environnements cloud.
Renforcer la sécurité des plateformes.',
   '{DevOps,Docker,AWS,Linux,Cybersécurité}', 'PUBLIEE', true, null, (now() at time zone 'Europe/Paris')::date + 60, now(), true, 1500),
  ('OFF-2026-003', 'Commercial·e grands comptes', 'VENTES', 'Paris', 'CDI',
   'Développer un portefeuille de grands comptes.
Négocier les contrats cadres.
Suivre la relation client dans le CRM.',
   '{Prospection,Négociation,CRM,Salesforce}', 'PUBLIEE', true, null, null, now(), true, 1000),
  ('OFF-2026-004', 'Alternant·e chargé·e de recrutement', 'RH', 'Paris', 'Alternance',
   'Rédiger et diffuser les offres.
Présélectionner les candidatures.
Organiser les entretiens avec les managers.',
   '{Recrutement,Sourcing,SIRH,Communication}', 'PUBLIEE', true, null, null, now(), false, null),
  ('OFF-2026-005', 'Chef·fe de projet marketing digital', 'MKT', 'Bordeaux', 'CDD',
   'Piloter les campagnes d''acquisition.
Suivre les indicateurs de performance.
Coordonner les prestataires.',
   '{SEO,Google Ads,Réseaux sociaux,Gestion de projet}', 'PUBLIEE', true, null, null, now(), true, 800),
  ('OFF-2026-006', 'Stagiaire contrôle de gestion', 'COMPTA', 'Lyon', 'Stage',
   'Participer à la clôture mensuelle.
Construire des tableaux de bord.',
   '{Contrôle de gestion,Excel,Analyse des coûts}', 'PUBLIEE', true, null, null, now(), false, null),
  ('OFF-2026-007', 'Consultant·e SAP logistique (mission)', 'LOG', 'Lille', 'Freelance',
   'Paramétrer le module de gestion des entrepôts.
Former les utilisateurs clés.',
   '{SAP,WMS,Supply Chain}', 'PUBLIEE', false, null, null, null, false, null),
  ('OFF-2026-008', 'Juriste droit social', 'JUR', 'Paris', 'CDI',
   'Conseiller les managers sur le droit du travail.
Rédiger les contrats et avenants.',
   '{Droit social,Droit des contrats,Rédaction juridique}', 'SUSPENDUE', false, null, null, null, true, 1000),
  ('OFF-2026-009', 'Acheteur·se projets', 'ACHAT', 'Lille', 'CDI',
   'Consulter et sélectionner les fournisseurs.',
   '{Gestion fournisseurs,Négociation}', 'BROUILLON', false, null, null, null, false, null)
  ) as v (reference, intitule, code_service, lieu, type_contrat, missions, competences, statut, ouverte_cooptation,
          cooptation_debut, cooptation_fin, cooptation_ouverte_le, prime_eligible, prime_montant_prevu)
 where not exists (select 1 from public.recrutement_offres o where o.reference = v.reference);

-- Une candidature directe existante, pour montrer la détection « déjà candidate » (L1-G08).
insert into public.recrutement_candidatures (id_offre, nom, prenom, email, cle_nom, source, statut)
select o.id, 'Lefèvre', 'Inès', 'ines.lefevre@exemple.fr', 'ines lefevre', 'DIRECTE', 'EN_COURS'
  from public.recrutement_offres o
 where o.reference = 'OFF-2026-001'
   and not exists (select 1 from public.recrutement_candidatures c where c.id_offre = o.id and c.email = 'ines.lefevre@exemple.fr');
