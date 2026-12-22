-- Entretiens & Performance, Lot 1 : réglages, référentiel de compétences, campagnes, dossiers et tables des Lots 2 et 3.
--
-- Les salariés, leur service et leur manager sont toujours lus dans public.collaborateurs ; `id_manager_evaluateur` est
-- l'évaluateur désigné à la génération du dossier, qui reste le même si le salarié change ensuite de manager.
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations. Les réglages modifiés depuis l'interface ne sont
-- jamais écrasés et le jeu de démonstration n'est posé qu'une fois (voir la fin du fichier).

/* ---------- Réglages (ligne unique) ---------- */

create table if not exists public.entretiens_parametres (
  id                            integer primary key default 1 check (id = 1),
  echelle_max                   smallint not null default 5 check (echelle_max between 1 and 10),
  mapping_sur_10                boolean not null default true,
  libelles_notes_json           jsonb not null default
    '{"1": "Non acquis", "2": "En cours d''acquisition", "3": "Acquis", "4": "Maîtrisé", "5": "Expert"}',
  libelles_eval_globale_json    jsonb not null default
    '{"1": "Insuffisant", "2": "À améliorer", "3": "Atteint", "4": "Dépasse les attentes", "5": "Exceptionnel"}',
  -- performance : note ≤ faible_max → Faible ; ≤ moyen_max → Moyen ; au-delà → Élevé. potentiel : un niveau par note.
  seuils_9box_json              jsonb not null default
    '{"performance": {"faible_max": 2, "moyen_max": 3}, "potentiel": {"1": "Faible", "2": "Moyen", "3": "Élevé"}}',
  -- Entretien de parcours professionnel : C. trav., art. L6315-1 (loi n° 2025-989 du 24/10/2025).
  delai_parcours_initial_mois   smallint not null default 12 check (delai_parcours_initial_mois between 1 and 60),
  delai_parcours_periodique_ans smallint not null default 4 check (delai_parcours_periodique_ans between 1 and 20),
  delai_etat_lieux_ans          smallint not null default 8 check (delai_etat_lieux_ans between 1 and 20),
  updated_at                    timestamptz not null default now()
);
insert into public.entretiens_parametres (id) values (1) on conflict (id) do nothing;

/* ---------- Référentiel de compétences ---------- */

create table if not exists public.entretiens_competences_ref (
  id         integer generated always as identity primary key,
  code       text not null unique check (char_length(code) between 2 and 40),
  libelle    text not null check (char_length(libelle) between 2 and 120),
  famille    text not null check (char_length(famille) between 2 and 80),
  actif      boolean not null default true,
  created_at timestamptz not null default now()
);

/* ---------- Campagnes et dossiers ---------- */

create table if not exists public.entretiens_campagnes (
  id                integer generated always as identity primary key,
  nom               text not null check (char_length(nom) between 2 and 120),
  type_campagne     text not null check (type_campagne in ('ANNUEL', 'PARCOURS_PRO', 'MI_ANNEE')),
  date_debut        date not null,
  date_cloture      date not null,
  population_type   text not null default 'TOUS' check (population_type in ('TOUS', 'SERVICE', 'CONTRAT')),
  population_valeur text,
  statut            text not null default 'BROUILLON' check (statut in ('BROUILLON', 'OUVERTE', 'CLOTUREE')),
  id_createur       integer references public.collaborateurs (id_collaborateur) on delete set null,
  created_at        timestamptz not null default now(),
  constraint entretiens_campagnes_dates_chk check (date_cloture >= date_debut),
  constraint entretiens_campagnes_population_chk check ((population_type = 'TOUS') = (population_valeur is null))
);
create index if not exists entretiens_campagnes_dates_idx on public.entretiens_campagnes (date_debut desc, id desc);

create table if not exists public.entretiens_dossiers (
  id                        integer generated always as identity primary key,
  id_campagne               integer not null references public.entretiens_campagnes (id) on delete cascade,
  id_collaborateur          integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  id_manager_evaluateur     integer references public.collaborateurs (id_collaborateur) on delete set null,
  statut                    text not null default 'BROUILLON' check (statut in ('BROUILLON', 'EN_COURS', 'SOUMIS', 'SIGNE')),
  bilan_manager             text,
  bilan_collaborateur       text,
  souhaits_mobilite         text,
  souhaits_formation        text,
  souhaits_evolution        text,
  note_globale              smallint check (note_globale between 1 and 5),
  commentaire_collaborateur text,
  vu_collaborateur_le       timestamptz,
  finalise_manager_le       timestamptz,
  updated_at                timestamptz not null default now(),
  constraint entretiens_dossiers_unique unique (id_campagne, id_collaborateur)
);
create index if not exists entretiens_dossiers_collaborateur_idx on public.entretiens_dossiers (id_collaborateur);
create index if not exists entretiens_dossiers_evaluateur_idx on public.entretiens_dossiers (id_manager_evaluateur);

/* ---------- Notes, objectifs et potentiels (écrans des Lots 2 et 3) ---------- */

create table if not exists public.entretiens_notes_competences (
  id            integer generated always as identity primary key,
  id_entretien  integer not null references public.entretiens_dossiers (id) on delete cascade,
  id_competence integer not null references public.entretiens_competences_ref (id),
  note_brute    smallint not null check (note_brute between 1 and 5),
  echelle_ref   smallint not null default 5 check (echelle_ref between 5 and 10),
  -- Note ramenée sur 10 (note × 2 sur l'échelle 5), comparable à celles de la Formation et du Recrutement.
  note_sur_10   numeric(4,2) generated always as (round(note_brute * 10.0 / echelle_ref, 2)) stored,
  commentaire   text,
  constraint entretiens_notes_unique unique (id_entretien, id_competence)
);
create index if not exists entretiens_notes_competence_idx on public.entretiens_notes_competences (id_competence);

create table if not exists public.entretiens_objectifs (
  id           integer generated always as identity primary key,
  id_entretien integer not null references public.entretiens_dossiers (id) on delete cascade,
  intitule     text not null check (char_length(intitule) between 2 and 200),
  indicateur   text,
  echeance     date,
  poids_pct    numeric(5,2) check (poids_pct between 0 and 100),
  statut       text not null default 'NON_DEMARRE' check (statut in ('NON_DEMARRE', 'EN_COURS', 'ATTEINT', 'NON_ATTEINT')),
  commentaire  text,
  updated_at   timestamptz not null default now()
);
create index if not exists entretiens_objectifs_entretien_idx on public.entretiens_objectifs (id_entretien);

create table if not exists public.entretiens_objectifs_suivi (
  id          integer generated always as identity primary key,
  id_objectif integer not null references public.entretiens_objectifs (id) on delete cascade,
  id_auteur   integer references public.collaborateurs (id_collaborateur) on delete set null,
  statut      text not null check (statut in ('NON_DEMARRE', 'EN_COURS', 'ATTEINT', 'NON_ATTEINT')),
  commentaire text,
  created_at  timestamptz not null default now()
);
create index if not exists entretiens_objectifs_suivi_idx on public.entretiens_objectifs_suivi (id_objectif, created_at desc);

create table if not exists public.entretiens_potentiels (
  id               integer generated always as identity primary key,
  id_collaborateur integer not null unique references public.collaborateurs (id_collaborateur) on delete cascade,
  potentiel        smallint not null check (potentiel between 1 and 3),
  motif            text,
  id_rh            integer references public.collaborateurs (id_collaborateur) on delete set null,
  updated_at       timestamptz not null default now()
);

/* ---------- Accès uniquement par le serveur de l'application ---------- */

alter table public.entretiens_parametres enable row level security;
alter table public.entretiens_competences_ref enable row level security;
alter table public.entretiens_campagnes enable row level security;
alter table public.entretiens_dossiers enable row level security;
alter table public.entretiens_notes_competences enable row level security;
alter table public.entretiens_objectifs enable row level security;
alter table public.entretiens_objectifs_suivi enable row level security;
alter table public.entretiens_potentiels enable row level security;
revoke all on public.entretiens_parametres, public.entretiens_competences_ref, public.entretiens_campagnes,
  public.entretiens_dossiers, public.entretiens_notes_competences, public.entretiens_objectifs,
  public.entretiens_objectifs_suivi, public.entretiens_potentiels from anon, authenticated;

/* ---------- Journal du Paramétrage ---------- */

-- La liste fermée de `section` est reposée à chaque rejeu par la migration 0041 : une nouvelle valeur y ferait échouer
-- `npm run db:migrate`. La rubrique précise donc la section, qui vaut « Entreprise » pour ces lignes.
alter table public.parametrage_historique add column if not exists rubrique text;

/* ---------- Jeu de démonstration ---------- */

insert into public.entretiens_competences_ref (code, libelle, famille) values
  ('COMMUNICATION', 'Communication', 'Savoir-être'),
  ('TRAVAIL_EQUIPE', 'Travail en équipe', 'Savoir-être'),
  ('AUTONOMIE', 'Autonomie et initiative', 'Savoir-être'),
  ('ORGANISATION', 'Organisation et gestion des priorités', 'Méthode'),
  ('RESOLUTION_PROBLEMES', 'Résolution de problèmes', 'Méthode'),
  ('EXPERTISE_METIER', 'Expertise métier', 'Technique'),
  ('OUTILS_NUMERIQUES', 'Maîtrise des outils numériques', 'Technique'),
  ('NEGOCIATION', 'Négociation commerciale', 'Relation client'),
  ('SATISFACTION_CLIENT', 'Écoute et satisfaction client', 'Relation client'),
  ('ENCADREMENT', 'Animation et encadrement d''équipe', 'Management')
on conflict (code) do nothing;

-- Une seule fois : tant qu'aucune campagne ni aucun potentiel n'existe. Un rejeu n'attribue donc jamais de note fictive
-- à un salarié arrivé depuis, et ne recrée pas une donnée de démonstration supprimée d'une base en service.
do $$
begin
  if not exists (select 1 from public.entretiens_campagnes) then
    insert into public.entretiens_campagnes (nom, type_campagne, date_debut, date_cloture, population_type, population_valeur, statut) values
      ('Entretien annuel 2023 (démo)', 'ANNUEL', '2023-11-01', '2023-12-15', 'SERVICE', 'VENTES', 'CLOTUREE'),
      ('Entretien annuel 2024 (démo)', 'ANNUEL', '2024-11-01', '2024-12-15', 'SERVICE', 'VENTES', 'CLOTUREE'),
      ('Entretien annuel 2025 (démo)', 'ANNUEL', '2025-11-01', '2025-12-15', 'SERVICE', 'VENTES', 'CLOTUREE');

    -- Pierre Chevalier (1047) et Claire Bonnet (1055), en CDI aux Ventes avant 2023.
    insert into public.entretiens_dossiers (id_campagne, id_collaborateur, id_manager_evaluateur, statut, bilan_manager,
        bilan_collaborateur, note_globale, vu_collaborateur_le, finalise_manager_le, updated_at)
    select k.id, c.id_collaborateur, c.id_manager, 'SIGNE', 'Bilan de démonstration.', 'Bilan de démonstration.', d.note,
           k.date_cloture - 5, k.date_cloture - 10, k.date_cloture - 5
      from (values (1047, 2023, 2), (1047, 2024, 3), (1047, 2025, 4),
                   (1055, 2023, 4), (1055, 2024, 4), (1055, 2025, 5)) as d (id_collaborateur, annee, note)
      join public.entretiens_campagnes k on k.nom = 'Entretien annuel ' || d.annee || ' (démo)'
      join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur and c.code_service = 'VENTES';

    -- Notes par compétence autour de la note globale, pour les courbes d'évolution du Lot 3.
    insert into public.entretiens_notes_competences (id_entretien, id_competence, note_brute)
    select e.id, r.id, greatest(1, least(5, e.note_globale + v.ecart))
      from public.entretiens_dossiers e
      join public.entretiens_campagnes k on k.id = e.id_campagne and k.nom like '%(démo)'
     cross join (values ('COMMUNICATION', 0), ('ORGANISATION', -1), ('EXPERTISE_METIER', 0),
                        ('NEGOCIATION', 1), ('SATISFACTION_CLIENT', 0)) as v (code, ecart)
      join public.entretiens_competences_ref r on r.code = v.code;
  end if;

  if not exists (select 1 from public.entretiens_potentiels) then
    insert into public.entretiens_potentiels (id_collaborateur, potentiel, motif)
    select c.id_collaborateur, 1 + c.id_collaborateur % 3, 'Donnée de démonstration'
      from public.collaborateurs c
     where c.code_service = 'VENTES'
       and (c.date_fin_contrat is null or c.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)
    on conflict (id_collaborateur) do nothing;
  end if;
end $$;
