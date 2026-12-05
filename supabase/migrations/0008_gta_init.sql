-- Étape 8 : GTA, Lot 1 (demandes d'absence, de télétravail et d'heures supplémentaires).
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations.

create table if not exists public.gta_demandes (
  id                 serial primary key,
  -- Sans cascade : l'historique des absences ne disparaît pas avec une fiche salarié.
  id_collaborateur   integer not null references public.collaborateurs (id_collaborateur),
  type_demande       text not null check (type_demande in
                       ('CP', 'RTT', 'MALADIE', 'TELETRAVAIL', 'HEURES_SUP', 'ABSENCE_NON_REMUNEREE')),
  date_debut         date not null,
  -- APRES_MIDI : la demande commence l'après-midi du premier jour.
  demi_journee_debut text not null default 'JOURNEE' check (demi_journee_debut in ('JOURNEE', 'APRES_MIDI')),
  date_fin           date not null,
  -- MATIN : la demande s'arrête le midi du dernier jour.
  demi_journee_fin   text not null default 'JOURNEE' check (demi_journee_fin in ('JOURNEE', 'MATIN')),
  -- Jours ouvrés hors week-ends et jours fériés ; 0 pour les heures supplémentaires.
  nb_jours_ouvres    numeric(5,2) not null default 0 check (nb_jours_ouvres >= 0),
  nb_heures          numeric(5,2) check (nb_heures is null or nb_heures > 0),
  statut             text not null default 'EN_ATTENTE' check (statut in
                       ('BROUILLON', 'EN_ATTENTE', 'VALIDEE', 'REFUSEE', 'ANNULEE')),
  commentaire        text check (commentaire is null or char_length(commentaire) <= 1000),
  motif_refus        text,
  id_valideur        integer references public.collaborateurs (id_collaborateur) on delete set null,
  created_at         timestamptz not null default now(),
  decided_at         timestamptz,
  constraint gta_demandes_periode_chk check (date_fin >= date_debut),
  -- Un même jour ne peut pas commencer l'après-midi et finir le matin.
  constraint gta_demandes_demi_journees_chk
    check (not (date_debut = date_fin and demi_journee_debut = 'APRES_MIDI' and demi_journee_fin = 'MATIN')),
  -- Le nombre d'heures est renseigné pour les heures supplémentaires, et seulement pour elles.
  constraint gta_demandes_heures_chk check ((type_demande = 'HEURES_SUP') = (nb_heures is not null))
);

create index if not exists gta_demandes_collaborateur_idx on public.gta_demandes (id_collaborateur, date_debut desc);
create index if not exists gta_demandes_en_attente_idx on public.gta_demandes (statut) where statut = 'EN_ATTENTE';

-- Compteur d'heures de récupération ; un salarié sans ligne a un solde de 0.
create table if not exists public.gta_compteurs_recup (
  id_collaborateur   integer primary key references public.collaborateurs (id_collaborateur) on delete cascade,
  solde_heures_recup numeric(6,2) not null default 0
);

-- Même politique que les autres tables : aucun accès avec la clé publique, lecture côté serveur uniquement.
alter table public.gta_demandes enable row level security;
revoke all on public.gta_demandes from anon, authenticated;
alter table public.gta_compteurs_recup enable row level security;
revoke all on public.gta_compteurs_recup from anon, authenticated;
