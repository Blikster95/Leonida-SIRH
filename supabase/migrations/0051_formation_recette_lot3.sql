-- Module Formation – corrections de recette du Lot 3 (Référentiel de compétences). Migration idempotente.
--   RC-06 : seuils des paliers paramétrables (Confirmé, Senior ; Expert = palier_expert existant), modification tracée.
--   RC-43, RC-41, RC-39, RC-27, RC-34 : niveaux attendus par service et par compétence (indicatifs, sans blocage).
--   RC-18 (À VALIDER) : auto-évaluation du salarié, jamais note officielle, activable par paramètre.
--   RC-48 : rappel des propositions de notes en attente (date du dernier rappel).

alter table public.formation_historique drop constraint if exists formation_historique_objet_check;
alter table public.formation_historique add constraint formation_historique_objet_check check (objet in (
  'FORMATION', 'SESSION', 'PROPOSITION', 'LISTE', 'INSCRIPTION', 'EXPORT', 'BESOIN', 'REALISATION', 'BUDGET', 'NOTE', 'COMPETENCE', 'FAMILLE',
  'CONSULTATION', 'PARAMETRE', 'ATTENDU'));

insert into public.formation_parametres (cle, valeur, description) values
  ('palier_confirme', '4', 'Lot 3, F3-04. Note minimale du palier « Confirmé » (Junior en dessous).'),
  ('palier_senior', '6', 'Lot 3, F3-04. Note minimale du palier « Senior » (le palier « Expert » commence à palier_expert).'),
  ('auto_evaluation_active', 'true', 'Lot 3, point À VALIDER. Le salarié peut saisir une auto-évaluation avant entretien : visible du manager et des RH, jamais note officielle.')
on conflict (cle) do nothing;

create table if not exists public.formation_niveaux_attendus (
  code_service text not null,
  competence   text not null references public.formation_competences (competence) on update cascade on delete cascade,
  niveau       smallint not null check (niveau between 1 and 10),
  id_auteur    integer references public.collaborateurs (id_collaborateur),
  modifie_le   timestamptz not null default now(),
  primary key (code_service, competence)
);

create table if not exists public.formation_auto_evaluations (
  id_collaborateur integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  competence       text not null references public.formation_competences (competence) on update cascade on delete cascade,
  niveau           smallint not null check (niveau between 1 and 10),
  commentaire      text check (char_length(commentaire) <= 1000),
  modifie_le       timestamptz not null default now(),
  primary key (id_collaborateur, competence)
);

alter table public.formation_notes_demandes add column if not exists rappel_le timestamptz;
