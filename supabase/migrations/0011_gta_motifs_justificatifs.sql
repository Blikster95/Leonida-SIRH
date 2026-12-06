-- Étape 11 : GTA, Lot 1 : motifs d'absence en 4 catégories, compteur CET et justificatifs.
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations (aucune donnée saisie n'est écrasée).

-- Nouveaux motifs. Codes historiques conservés : MALADIE = « Arrêt de travail »,
-- ABSENCE_NON_REMUNEREE = « Congé sans solde ».
alter table public.gta_demandes drop constraint if exists gta_demandes_type_demande_check;
-- not valid : la liste complète (CONGE_SABBATIQUE…) est reposée et validée par la migration 0018 ; sans cela, le rejeu
-- de cette migration échouerait dès qu'une demande d'un motif plus récent existe.
alter table public.gta_demandes add constraint gta_demandes_type_demande_check check (type_demande in (
  'CP', 'RTT', 'CET', 'RECUPERATION', 'REPOS_COMPENSATEUR', 'RCE',
  'MARIAGE_SALARIE', 'MARIAGE_FAMILLE', 'DECES_FAMILLE', 'ENFANT_MALADE', 'PROCHE_AIDANT', 'ACCORD_HANDICAP',
  'CONTRAT_ECOLE', 'FORMATION_PAYEE', 'BILAN_COMPETENCES',
  'TELETRAVAIL', 'MALADIE', 'ABSENCE_REMUNEREE', 'ABSENCE_NON_REMUNEREE',
  'GARDE_NATIONALE_PAYEE', 'GARDE_NATIONALE_NON_PAYEE', 'FORMATION_POMPIER',
  'HEURES_SUP'
)) not valid;

-- Compte épargne-temps (jours) ; un salarié sans ligne a un solde de 0.
create table if not exists public.gta_compteurs_cet (
  id_collaborateur integer primary key references public.collaborateurs (id_collaborateur) on delete cascade,
  solde_jours_cet  numeric(6,2) not null default 0 check (solde_jours_cet >= 0)
);

-- Justificatif joint à une demande (obligatoire pour un arrêt de travail), stocké en base.
create table if not exists public.gta_justificatifs (
  id          serial primary key,
  id_demande  integer not null unique references public.gta_demandes (id) on delete cascade,
  nom_fichier text not null check (char_length(nom_fichier) between 1 and 200),
  type_mime   text not null check (type_mime in ('application/pdf', 'image/jpeg', 'image/png')),
  -- 900 Ko au plus : limite d'envoi d'une Server Action (1 Mo, formulaire compris).
  taille      integer not null check (taille > 0 and taille <= 921600),
  contenu     bytea not null,
  created_at  timestamptz not null default now(),
  constraint gta_justificatifs_taille_chk check (octet_length(contenu) = taille)
);

-- Même politique que les autres tables : aucun accès avec la clé publique, lecture côté serveur uniquement.
alter table public.gta_compteurs_cet enable row level security;
revoke all on public.gta_compteurs_cet from anon, authenticated;
alter table public.gta_justificatifs enable row level security;
revoke all on public.gta_justificatifs from anon, authenticated;
