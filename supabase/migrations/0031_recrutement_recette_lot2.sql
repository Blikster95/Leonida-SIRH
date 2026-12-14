-- Recrutement, corrections de la recette du Lot 2 (14/12/2026) et évolutions demandées.
--   - Équipe recrutement limitée aux matricules désignés (1012 responsable RH, 1004 chargé de recrutement) :
--     seuls eux accèdent à l'espace de gestion (Cooptation, Pilotage recrutement) et reçoivent les alertes RH
--     (recette P-48, P-89). Le profil RH_ADMIN ne suffit plus.
--   - Pièces jointes des demandes et des offres (fiche de poste, etc.) ; formats élargis pour les documents
--     des candidatures.
--   - Retrait de l'analyse de compatibilité du traitement des demandes (le Lot 3 sera un outil à part).
-- Rejouable : `npm run db:migrate` rejoue tous les fichiers.

-- ---------------------------------------------------------------------------------------------------
-- Équipe recrutement : liste fermée. Tout autre membre est retiré ; la liste se modifie ici, en SQL.
-- ---------------------------------------------------------------------------------------------------
insert into public.recrutement_equipe (id_collaborateur, role) values
  (1012, 'RESPONSABLE'),
  (1004, 'CHARGE')
on conflict (id_collaborateur) do update set role = excluded.role;
delete from public.recrutement_equipe where id_collaborateur not in (1012, 1004);

-- ---------------------------------------------------------------------------------------------------
-- Pièces jointes des demandes et des offres. Une ligne = un fichier rattaché à UNE demande OU UNE offre.
-- Taille plafonnée sous la limite d'envoi des Server Actions (1 Mo).
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.recrutement_pieces_jointes (
  id           bigint generated always as identity primary key,
  id_demande   bigint references public.recrutement_demandes (id) on delete cascade,
  id_offre     bigint references public.recrutement_offres (id) on delete cascade,
  nom_fichier  text not null check (char_length(nom_fichier) between 1 and 200),
  type_mime    text not null check (type_mime in (
                 'application/pdf',
                 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                 'image/png',
                 'image/jpeg')),
  taille       integer not null check (taille between 1 and 972800),
  contenu      bytea not null check (octet_length(contenu) between 1 and 972800),
  id_auteur    integer references public.collaborateurs (id_collaborateur) on delete set null,
  ajoute_le    timestamptz not null default now(),
  constraint recrutement_pieces_jointes_objet_ck check (num_nonnulls(id_demande, id_offre) = 1)
);
create index if not exists recrutement_pj_demande_idx on public.recrutement_pieces_jointes (id_demande) where id_demande is not null;
create index if not exists recrutement_pj_offre_idx on public.recrutement_pieces_jointes (id_offre) where id_offre is not null;
alter table public.recrutement_pieces_jointes enable row level security;
revoke all on public.recrutement_pieces_jointes from anon, authenticated;

-- Documents des candidatures : mêmes formats que les pièces jointes.
alter table public.recrutement_documents drop constraint if exists recrutement_documents_type_mime_check;
alter table public.recrutement_documents add constraint recrutement_documents_type_mime_check check (type_mime in (
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg'));

-- Historique : les pièces jointes sont tracées sur leur demande ou leur offre (objets existants).

-- ---------------------------------------------------------------------------------------------------
-- Paramètres des pièces jointes ; l'analyse de compatibilité ne bloque plus la publication (Lot 3 à part).
-- ---------------------------------------------------------------------------------------------------
insert into public.recrutement_parametres (cle, valeur, description) values
  ('pj_taille_max_ko', '900',
   'Taille maximale d''une pièce jointe (demande, offre, candidature), en Ko. Plafond technique : 950 Ko.'),
  ('pj_max_par_objet', '10',
   'Nombre maximal de pièces jointes par demande ou par offre.'),
  ('pj_formats', '["PDF", "DOCX", "XLSX", "PNG", "JPG"]',
   'Formats acceptés, contrôlés sur le contenu réel du fichier (pas seulement l''extension).')
on conflict (cle) do nothing;
delete from public.recrutement_parametres where cle = 'compatibilite_suspend_publication';

-- ---------------------------------------------------------------------------------------------------
-- Jeu de test : un brouillon d'Alice Garcia pour retester la suppression (recette P-17), s'il n'y en a plus.
-- ---------------------------------------------------------------------------------------------------
insert into public.recrutement_demandes
  (reference, id_demandeur, id_manager_equipe, code_service, intitule, lieu, type_contrat, nb_postes, motif,
   missions, competences, priorite, statut)
select 'DEM-2026-' || lpad((coalesce(max(substring(reference from '\d+$')::int), 0) + 1)::text, 3, '0'),
       1043, 1043, 'VENTES', 'Brouillon de test : assistant·e ADV', 'Lyon', 'CDD', 1, 'ACCROISSEMENT',
       'Brouillon de recette (P-17) : à supprimer.', '{}', 'NORMALE', 'BROUILLON'
  from public.recrutement_demandes
 where reference like 'DEM-2026-%'
having not exists (select 1 from public.recrutement_demandes where id_demandeur = 1043 and statut = 'BROUILLON');
