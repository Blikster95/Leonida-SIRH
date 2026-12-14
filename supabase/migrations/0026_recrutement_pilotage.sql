-- Recrutement, Lot 2 : Pilotage du recrutement (EB v0.4 du 06/12/2026).
--   Demandes de recrutement (onglet Besoin, Demandes et processus), offres enrichies (cycle de vie, demande
--   liée ou exception tracée, diffusion), candidatures (parcours en étapes, doublons et fusion, documents,
--   commentaires internes), entretiens et intervenants, demandes d'analyse de compatibilité (Lot 3, socle).
-- Rejouable : `npm run db:migrate` rejoue tous les fichiers. Les tables Lot 1 sont enrichies, jamais remplacées.

-- ---------------------------------------------------------------------------------------------------
-- Paramètres « À VALIDER » du Lot 2 (EB § 8). Seul le profil SIRH les modifie, en SQL.
-- ---------------------------------------------------------------------------------------------------
insert into public.recrutement_parametres (cle, valeur, description) values
  ('circuit_validation', '"RH"',
   'À VALIDER n° 1. RH : une seule étape RH (chargé ou responsable). RESPONSABLE_RH : le chargé propose, le responsable RH valide.'),
  ('acces_manager_candidatures', '"LIMITE"',
   'À VALIDER n° 7. AUCUN : le manager ne voit que l''état. LIMITE : identité, CV et lettre des candidatures de son périmètre, sans commentaires internes ni évaluations.'),
  ('avis_manager_entretien', 'false',
   'À VALIDER n° 3 / L2-M05. true : le manager intervenant saisit son avis et son évaluation dans l''outil.'),
  ('seuil_demande_jours', '5',
   'À VALIDER (L2-D05). Demande soumise non traitée depuis N jours : signalée en retard.'),
  ('seuil_processus_jours', '10',
   'À VALIDER (L2-D05). Processus sans action depuis N jours : signalé bloqué.'),
  ('retention_candidatures_mois', '24',
   'À VALIDER n° 5. Conservation des candidatures après le dernier contact, puis anonymisation.'),
  ('information_candidat', '"Les données de la personne candidate sont utilisées pour ce recrutement et conservées 24 mois après le dernier contact. Elle peut exercer ses droits auprès du service RH."',
   'À VALIDER n° 5. Mention d''information des candidats, rappelée à la saisie manuelle.'),
  ('compatibilite_suspend_publication', 'false',
   'À VALIDER n° 8. true : une analyse de compatibilité interne en cours bloque la publication de l''offre.'),
  ('motifs_refus_candidature', '["Profil ne correspondant pas au poste", "Expérience insuffisante", "Compétences techniques insuffisantes", "Prétentions salariales", "Candidat retenu sur un autre profil", "Désistement du candidat", "Poste pourvu ou annulé", "Autre"]',
   'L2-C06. Liste normalisée des motifs de refus d''une candidature.')
on conflict (cle) do nothing;

-- ---------------------------------------------------------------------------------------------------
-- Demandes de recrutement (L2-B, L2-D).
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.recrutement_demandes (
  id                    bigint generated always as identity primary key,
  reference             text not null unique,
  -- Auteur de la demande ; le manager de l'équipe concernée peut être un manager de son périmètre.
  id_demandeur          integer not null references public.collaborateurs (id_collaborateur),
  id_manager_equipe     integer not null references public.collaborateurs (id_collaborateur),
  code_service          text not null,
  intitule              text not null check (char_length(intitule) between 3 and 150),
  lieu                  text not null default '' check (char_length(lieu) <= 80),
  type_contrat          text not null check (type_contrat in ('CDI', 'CDD', 'Alternance', 'Freelance', 'Stage')),
  nb_postes             integer not null default 1 check (nb_postes between 1 and 50),
  motif                 text not null check (motif in ('CREATION', 'REMPLACEMENT', 'ACCROISSEMENT', 'AUTRE')),
  motif_precision       text check (motif_precision is null or char_length(motif_precision) <= 200),
  date_prise_poste      date,
  missions              text not null default '' check (char_length(missions) <= 4000),
  competences           text[] not null default '{}',
  qualifications        text not null default '' check (char_length(qualifications) <= 2000),
  niveau_experience     text check (niveau_experience in ('DEBUTANT', 'JUNIOR', 'CONFIRME', 'SENIOR', 'EXPERT')),
  priorite              text not null default 'NORMALE' check (priorite in ('BASSE', 'NORMALE', 'HAUTE', 'URGENTE')),
  justification         text not null default '' check (char_length(justification) <= 2000),
  informations          text not null default '' check (char_length(informations) <= 2000),
  statut                text not null default 'BROUILLON'
                        check (statut in ('BROUILLON', 'SOUMISE', 'EN_ATTENTE_VALIDATION', 'ANALYSE_RH', 'VALIDEE', 'REFUSEE', 'COMPLEMENT')),
  -- Dernier commentaire RH visible du manager (complément ou refus) et dernière réponse du manager.
  commentaire_rh        text check (commentaire_rh is null or char_length(commentaire_rh) <= 2000),
  reponse_manager       text check (reponse_manager is null or char_length(reponse_manager) <= 2000),
  id_charge             integer references public.collaborateurs (id_collaborateur) on delete set null,
  soumise_le            timestamptz,
  decidee_le            timestamptz,
  id_decideur           integer references public.collaborateurs (id_collaborateur) on delete set null,
  derniere_action_le    timestamptz not null default now(),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint recrutement_demandes_motif_ck check (motif <> 'AUTRE' or coalesce(motif_precision, '') <> '')
);

create index if not exists recrutement_demandes_statut_idx on public.recrutement_demandes (statut, derniere_action_le);
create index if not exists recrutement_demandes_equipe_idx on public.recrutement_demandes (id_manager_equipe);
create index if not exists recrutement_demandes_demandeur_idx on public.recrutement_demandes (id_demandeur);

-- ---------------------------------------------------------------------------------------------------
-- Offres : fiche complète (L2-O01), demande liée ou exception tracée (L2-O02), diffusion (L2-O03).
-- ---------------------------------------------------------------------------------------------------
alter table public.recrutement_offres add column if not exists id_demande bigint references public.recrutement_demandes (id) on delete set null;
alter table public.recrutement_offres add column if not exists description_entreprise text not null default '';
alter table public.recrutement_offres add column if not exists description_service text not null default '';
alter table public.recrutement_offres add column if not exists profil_recherche text not null default '';
alter table public.recrutement_offres add column if not exists remuneration text not null default '';
alter table public.recrutement_offres add column if not exists date_publication date;
alter table public.recrutement_offres add column if not exists date_cloture date;
alter table public.recrutement_offres add column if not exists exception_sans_demande boolean not null default false;
alter table public.recrutement_offres add column if not exists exception_motif text;
alter table public.recrutement_offres add column if not exists exception_par integer references public.collaborateurs (id_collaborateur) on delete set null;
alter table public.recrutement_offres add column if not exists exception_le timestamptz;
alter table public.recrutement_offres add column if not exists diffusion_salaries boolean not null default true;
alter table public.recrutement_offres add column if not exists diffusion_site_carriere boolean not null default false;
alter table public.recrutement_offres add column if not exists diffusion_plateformes text[] not null default '{}';
alter table public.recrutement_offres add column if not exists created_by integer references public.collaborateurs (id_collaborateur) on delete set null;

create index if not exists recrutement_offres_demande_idx on public.recrutement_offres (id_demande);

-- Offres antérieures au Lot 2 : rattachées à aucune demande, donc couvertes par une exception de reprise.
update public.recrutement_offres
   set exception_sans_demande = true,
       exception_motif = 'Offre antérieure au Lot 2 (reprise des données)',
       exception_le = coalesce(exception_le, now())
 where id_demande is null and not exception_sans_demande;

alter table public.recrutement_offres drop constraint if exists recrutement_offres_demande_ck;
alter table public.recrutement_offres add constraint recrutement_offres_demande_ck
  check (id_demande is not null or (exception_sans_demande and coalesce(exception_motif, '') <> ''));

-- ---------------------------------------------------------------------------------------------------
-- Candidatures : parcours en étapes (L2-C04), origine, spontanées, doublons et fusion (L2-C03), RGPD.
-- ---------------------------------------------------------------------------------------------------
alter table public.recrutement_candidatures alter column id_offre drop not null;
alter table public.recrutement_candidatures drop constraint if exists recrutement_candidatures_statut_check;
alter table public.recrutement_candidatures drop constraint if exists recrutement_candidatures_source_check;

update public.recrutement_candidatures set statut = case statut
    when 'NOUVELLE' then 'RECUE' when 'EN_COURS' then 'PRESELECTION' when 'RECRUTEE' then 'FINALISEE' else statut end
 where statut in ('NOUVELLE', 'EN_COURS', 'RECRUTEE');
update public.recrutement_candidatures set source = case source
    when 'DIRECTE' then 'SITE_CARRIERE' when 'JOBBOARD' then 'PLATEFORME' when 'AUTRE' then 'MANUELLE' else source end
 where source in ('DIRECTE', 'JOBBOARD', 'AUTRE');

alter table public.recrutement_candidatures alter column statut set default 'RECUE';
alter table public.recrutement_candidatures alter column source set default 'MANUELLE';
alter table public.recrutement_candidatures add constraint recrutement_candidatures_statut_check
  check (statut in ('RECUE', 'PRESELECTION', 'ENTRETIEN_RH', 'ENTRETIEN_MANAGER', 'ENTRETIEN_COMPLEMENTAIRE',
                    'DECISION', 'PROPOSITION', 'FINALISEE', 'REFUSEE'));
alter table public.recrutement_candidatures add constraint recrutement_candidatures_source_check
  check (source in ('SITE_CARRIERE', 'PLATEFORME', 'COOPTATION', 'MANUELLE'));

alter table public.recrutement_candidatures add column if not exists plateforme text check (plateforme is null or char_length(plateforme) <= 80);
alter table public.recrutement_candidatures add column if not exists motif_refus_code text;
alter table public.recrutement_candidatures add column if not exists fusionnee_dans bigint references public.recrutement_candidatures (id) on delete set null;
alter table public.recrutement_candidatures add column if not exists doublon_signale boolean not null default false;
alter table public.recrutement_candidatures add column if not exists information_attestee boolean not null default false;
alter table public.recrutement_candidatures add column if not exists etape_changee_le timestamptz not null default now();
alter table public.recrutement_candidatures add column if not exists dernier_contact_le timestamptz not null default now();
alter table public.recrutement_candidatures add column if not exists anonymisee_le timestamptz;
alter table public.recrutement_candidatures add column if not exists updated_at timestamptz not null default now();

alter table public.recrutement_candidatures drop constraint if exists recrutement_candidatures_refus_ck;
alter table public.recrutement_candidatures add constraint recrutement_candidatures_refus_ck
  check (statut <> 'REFUSEE' or coalesce(motif_refus_code, motif_refus, '') <> '');

create index if not exists recrutement_candidatures_doublon_idx on public.recrutement_candidatures (email, cle_nom);
create index if not exists recrutement_candidatures_statut_idx on public.recrutement_candidatures (statut, etape_changee_le);

-- Commentaires internes et échanges (L2-C02, L2-C07) : jamais lus par l'espace manager.
create table if not exists public.recrutement_candidature_notes (
  id              bigint generated always as identity primary key,
  id_candidature  bigint not null references public.recrutement_candidatures (id) on delete cascade,
  type            text not null check (type in ('COMMENTAIRE', 'ECHANGE')),
  contenu         text not null check (char_length(contenu) between 1 and 4000),
  id_auteur       integer references public.collaborateurs (id_collaborateur) on delete set null,
  cree_le         timestamptz not null default now()
);
create index if not exists recrutement_candidature_notes_idx on public.recrutement_candidature_notes (id_candidature, cree_le desc);

-- Documents (CV, lettre de motivation, autres), plafonnés comme le CV du Lot 1.
create table if not exists public.recrutement_documents (
  id              bigint generated always as identity primary key,
  id_candidature  bigint not null references public.recrutement_candidatures (id) on delete cascade,
  type            text not null check (type in ('CV', 'LETTRE', 'AUTRE')),
  nom_fichier     text not null check (char_length(nom_fichier) between 1 and 200),
  type_mime       text not null check (type_mime in ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  contenu         bytea not null check (octet_length(contenu) between 1 and 972800),
  id_auteur       integer references public.collaborateurs (id_collaborateur) on delete set null,
  ajoute_le       timestamptz not null default now()
);
create index if not exists recrutement_documents_idx on public.recrutement_documents (id_candidature);

-- ---------------------------------------------------------------------------------------------------
-- Entretiens et intervenants (L2-C05), avis du manager paramétrable (L2-M05).
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.recrutement_entretiens (
  id              bigint generated always as identity primary key,
  id_candidature  bigint not null references public.recrutement_candidatures (id) on delete cascade,
  type            text not null check (type in ('RH', 'MANAGER', 'COMPLEMENTAIRE')),
  debut           timestamptz not null,
  duree_minutes   integer not null default 60 check (duree_minutes between 15 and 480),
  modalite        text not null default 'SUR_SITE' check (modalite in ('SUR_SITE', 'VISIO', 'TELEPHONE')),
  lieu            text not null default '' check (char_length(lieu) <= 200),
  statut          text not null default 'PROGRAMME' check (statut in ('PROGRAMME', 'REALISE', 'ANNULE')),
  compte_rendu    text check (compte_rendu is null or char_length(compte_rendu) <= 4000),
  id_auteur       integer references public.collaborateurs (id_collaborateur) on delete set null,
  cree_le         timestamptz not null default now()
);
create index if not exists recrutement_entretiens_idx on public.recrutement_entretiens (id_candidature, debut);

create table if not exists public.recrutement_entretien_intervenants (
  id_entretien      bigint not null references public.recrutement_entretiens (id) on delete cascade,
  id_collaborateur  integer not null references public.collaborateurs (id_collaborateur),
  avis              text check (avis in ('FAVORABLE', 'RESERVE', 'DEFAVORABLE')),
  evaluation        text check (evaluation is null or char_length(evaluation) <= 2000),
  saisi_le          timestamptz,
  primary key (id_entretien, id_collaborateur)
);
create index if not exists recrutement_entretien_intervenants_idx on public.recrutement_entretien_intervenants (id_collaborateur);

-- ---------------------------------------------------------------------------------------------------
-- Lot 3 (socle) : demandes d'analyse de compatibilité interne, lancées depuis une demande (L2-N04).
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.recrutement_analyses_compatibilite (
  id            bigint generated always as identity primary key,
  id_demande    bigint not null references public.recrutement_demandes (id) on delete cascade,
  statut        text not null default 'DEMANDEE' check (statut in ('DEMANDEE', 'EN_COURS', 'TERMINEE', 'ANNULEE')),
  -- Rempli par le Lot 3 : profils internes compatibles, scores, suite donnée.
  resultat      jsonb,
  demandee_par  integer references public.collaborateurs (id_collaborateur) on delete set null,
  demandee_le   timestamptz not null default now(),
  terminee_le   timestamptz
);
create index if not exists recrutement_analyses_demande_idx on public.recrutement_analyses_compatibilite (id_demande, demandee_le desc);

-- ---------------------------------------------------------------------------------------------------
-- Traçabilité : nouvelles familles d'objets.
-- ---------------------------------------------------------------------------------------------------
alter table public.recrutement_historique drop constraint if exists recrutement_historique_objet_check;
alter table public.recrutement_historique add constraint recrutement_historique_objet_check
  check (objet in ('OFFRE', 'COOPTATION', 'CANDIDATURE', 'EXPORT', 'DEMANDE'));

-- Sécurité : accès uniquement côté serveur (comme le Lot 1).
do $$
declare t text;
begin
  foreach t in array array['recrutement_demandes', 'recrutement_candidature_notes', 'recrutement_documents',
                           'recrutement_entretiens', 'recrutement_entretien_intervenants', 'recrutement_analyses_compatibilite']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------------
-- RGPD : anonymise les candidatures sans contact depuis `retention_candidatures_mois` (processus terminé),
-- supprime documents et commentaires. Appelée par l'écran production ; planifiable (pg_cron).
-- ---------------------------------------------------------------------------------------------------
create or replace function public.recrutement_anonymiser_candidatures() returns integer language plpgsql as $$
declare
  mois integer := coalesce((select (valeur #>> '{}')::integer from public.recrutement_parametres where cle = 'retention_candidatures_mois'), 24);
  n integer;
begin
  with cibles as (
    select id from public.recrutement_candidatures
     where anonymisee_le is null and statut in ('FINALISEE', 'REFUSEE')
       and dernier_contact_le < now() - make_interval(months => mois)
  ), docs as (
    delete from public.recrutement_documents d using cibles c where d.id_candidature = c.id
  ), notes as (
    delete from public.recrutement_candidature_notes n using cibles c where n.id_candidature = c.id
  )
  update public.recrutement_candidatures k
     set nom = 'Anonymisé', prenom = 'Candidat', email = 'anonymise-' || k.id || '@invalid', cle_nom = 'anonymise-' || k.id,
         telephone = null, linkedin = null, evaluation = null, motif_refus = null, anonymisee_le = now()
    from cibles c where k.id = c.id;
  get diagnostics n = row_count;
  if n > 0 then
    insert into public.recrutement_historique (objet, id_objet, action, nouvelle_valeur)
    values ('CANDIDATURE', null, 'ANONYMISATION_RGPD', n || ' candidature(s)');
  end if;
  return n;
end $$;

-- ---------------------------------------------------------------------------------------------------
-- Données de démonstration (rejouables).
-- ---------------------------------------------------------------------------------------------------
insert into public.recrutement_demandes
  (reference, id_demandeur, id_manager_equipe, code_service, intitule, lieu, type_contrat, nb_postes, motif, date_prise_poste,
   missions, competences, niveau_experience, priorite, justification, statut, soumise_le, decidee_le, id_decideur, id_charge,
   derniere_action_le, created_at)
values
  ('DEM-2026-001', 1043, 1043, 'VENTES', 'Responsable d''équipe commerciale', 'Lyon', 'CDI', 1, 'CREATION', '2027-02-01',
   'Encadrer une équipe de 8 commerciaux. Fixer et suivre les objectifs.', '{Management,Négociation,CRM}', 'SENIOR', 'HAUTE',
   'Ouverture de l''agence de Lyon.', 'VALIDEE', now() - interval '20 days', now() - interval '15 days', 1012, 1012,
   now() - interval '3 days', now() - interval '21 days'),
  ('DEM-2026-002', 1024, 1024, 'IT', 'Ingénieur·e DevOps', 'Lyon', 'CDI', 1, 'ACCROISSEMENT', '2027-01-15',
   'Industrialiser les déploiements et la supervision.', '{DevOps,Docker,AWS}', 'CONFIRME', 'URGENTE',
   'Charge accrue sur la plateforme.', 'VALIDEE', now() - interval '30 days', now() - interval '27 days', 1012, 1012,
   now() - interval '14 days', now() - interval '31 days'),
  ('DEM-2026-003', 1043, 1043, 'VENTES', 'Assistant·e commercial·e', 'Paris', 'CDD', 1, 'REMPLACEMENT', '2027-01-05',
   'Gérer l''administration des ventes pendant un congé maternité.', '{CRM,Excel}', 'JUNIOR', 'NORMALE',
   'Remplacement d''un congé maternité de 6 mois.', 'SOUMISE', now() - interval '8 days', null, null, null,
   now() - interval '8 days', now() - interval '9 days'),
  ('DEM-2026-004', 1076, 1076, 'MKT', 'Chargé·e de communication', 'Bordeaux', 'CDI', 1, 'CREATION', '2027-03-01',
   'Piloter la communication externe et les réseaux sociaux.', '{"Réseaux sociaux",SEO}', 'CONFIRME', 'NORMALE',
   'Nouvelle stratégie de marque.', 'COMPLEMENT', now() - interval '6 days', null, null, 1012,
   now() - interval '2 days', now() - interval '7 days'),
  ('DEM-2026-005', 1039, 1039, 'COMPTA', 'Comptable fournisseurs', 'Paris', 'CDI', 1, 'REMPLACEMENT', '2027-02-15',
   'Saisie et contrôle des factures fournisseurs.', '{Excel,"Analyse des coûts"}', 'CONFIRME', 'HAUTE',
   'Départ en retraite.', 'ANALYSE_RH', now() - interval '4 days', null, null, 1012,
   now() - interval '1 day', now() - interval '5 days'),
  ('DEM-2026-006', 1043, 1060, 'VENTES', 'Commercial·e terrain', 'Lyon', 'Alternance', 2, 'ACCROISSEMENT', '2027-09-01',
   'Prospection terrain sur la région lyonnaise.', '{Prospection}', 'DEBUTANT', 'BASSE',
   'Renfort de l''équipe de Pierre Vincent.', 'BROUILLON', null, null, null, null, now(), now())
on conflict (reference) do nothing;

update public.recrutement_demandes set commentaire_rh = 'Merci de préciser le budget et le périmètre exact du poste (externe seule ou interne aussi).'
 where reference = 'DEM-2026-004' and commentaire_rh is null;

update public.recrutement_offres o set id_demande = d.id, exception_sans_demande = false, exception_motif = null, exception_le = null
  from public.recrutement_demandes d
 where o.id_demande is null and ((o.reference = 'OFF-2026-010' and d.reference = 'DEM-2026-001')
                                 or (o.reference = 'OFF-2026-002' and d.reference = 'DEM-2026-002'));

update public.recrutement_offres set date_publication = coalesce(date_publication, created_at::date)
 where statut in ('PUBLIEE', 'SUSPENDUE', 'CLOTUREE');
update public.recrutement_offres set id_charge_recrutement = 1012 where reference in ('OFF-2026-002', 'OFF-2026-010') and id_charge_recrutement is null;

insert into public.recrutement_candidatures
  (id_offre, nom, prenom, email, cle_nom, telephone, source, plateforme, statut, information_attestee, etape_changee_le, created_at, created_by)
select o.id, v.nom, v.prenom, v.email, v.cle, v.tel, v.source, v.plateforme, v.statut, true, now() - v.depuis, now() - v.cree, 1012
  from (values
    ('OFF-2026-010', 'Martin', 'Lucas', 'lucas.martin@example.test', 'lucas martin', '0601020304', 'SITE_CARRIERE', null, 'ENTRETIEN_MANAGER', interval '2 days', interval '12 days'),
    ('OFF-2026-010', 'Bernard', 'Chloé', 'chloe.bernard@example.test', 'chloe bernard', null, 'PLATEFORME', 'LinkedIn', 'PRESELECTION', interval '5 days', interval '9 days'),
    ('OFF-2026-010', 'Petit', 'Hugo', 'hugo.petit@example.test', 'hugo petit', null, 'PLATEFORME', 'Indeed', 'RECUE', interval '1 day', interval '1 day'),
    ('OFF-2026-002', 'Roux', 'Manon', 'manon.roux@example.test', 'manon roux', '0611223344', 'SITE_CARRIERE', null, 'PROPOSITION', interval '3 days', interval '25 days'),
    ('OFF-2026-002', 'Fournier', 'Théo', 'theo.fournier@example.test', 'theo fournier', null, 'MANUELLE', null, 'ENTRETIEN_RH', interval '16 days', interval '20 days'),
    (null, 'Girard', 'Léa', 'lea.girard@example.test', 'lea girard', null, 'SITE_CARRIERE', null, 'RECUE', interval '4 days', interval '4 days')
  ) as v(ref, nom, prenom, email, cle, tel, source, plateforme, statut, depuis, cree)
  left join public.recrutement_offres o on o.reference = v.ref
 where not exists (select 1 from public.recrutement_candidatures k where k.email = v.email);

insert into public.recrutement_entretiens (id_candidature, type, debut, duree_minutes, modalite, lieu, id_auteur)
select k.id, 'MANAGER', date_trunc('day', now()) + interval '3 days 10 hours', 60, 'SUR_SITE', 'Agence de Lyon', 1012
  from public.recrutement_candidatures k
 where k.email = 'lucas.martin@example.test'
   and not exists (select 1 from public.recrutement_entretiens e where e.id_candidature = k.id);

insert into public.recrutement_entretien_intervenants (id_entretien, id_collaborateur)
select e.id, x.id from public.recrutement_entretiens e
  join public.recrutement_candidatures k on k.id = e.id_candidature and k.email = 'lucas.martin@example.test'
  cross join (values (1043), (1012)) as x(id)
on conflict do nothing;
