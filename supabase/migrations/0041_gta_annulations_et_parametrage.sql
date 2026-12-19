-- GTA : demandes d'annulation d'une absence déjà validée, horaire du 39H et journal du paramétrage GTA.
--
-- Le statut de la demande reste VALIDEE tant que l'annulation n'est pas acceptée : l'absence est toujours due, et les
-- écrans qui lisent ce statut (ADP > Événement, accueil, plannings, exports) restent justes. Chaque demande
-- d'annulation est une ligne de gta_annulations, jamais effacée : une annulation refusée puis redemandée garde sa trace.
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations.

do $$
begin
  if to_regclass('public.gta_annulations') is null then
    create table public.gta_annulations (
      id           integer generated always as identity primary key,
      id_demande   integer not null references public.gta_demandes (id) on delete cascade,
      motif        text check (motif is null or char_length(motif) <= 500),
      statut       text not null default 'EN_ATTENTE' check (statut in ('EN_ATTENTE', 'ACCEPTEE', 'REFUSEE')),
      motif_refus  text check (motif_refus is null or char_length(motif_refus) <= 500),
      id_decideur  integer references public.collaborateurs (id_collaborateur) on delete set null,
      demandee_le  timestamptz not null default now(),
      decidee_le   timestamptz,
      constraint gta_annulations_decision_chk check ((statut = 'EN_ATTENTE') = (decidee_le is null))
    );

    -- Une seule fois (à la création de la table) : 08h30 – 17h30 avec 60 min de pause donnait 40 h par semaine.
    -- 08h30 – 17h18 = 7 h 48 par jour, soit 39 h. Un horaire modifié entre-temps depuis l'interface est conservé.
    update public.gta_cycles_travail
       set heure_fin = '17:18'
     where code = '39H' and heure_debut = '08:30' and heure_fin = '17:30' and pause_dejeuner_min = 60;
  end if;
end $$;

-- Une seule annulation en cours par demande ; lecture de la dernière annulation d'une demande.
create unique index if not exists gta_annulations_en_attente_idx on public.gta_annulations (id_demande) where statut = 'EN_ATTENTE';
create index if not exists gta_annulations_demande_idx on public.gta_annulations (id_demande, id desc);

alter table public.gta_annulations enable row level security;
revoke all on public.gta_annulations from anon, authenticated;

-- Journal du Paramétrage (migration 0036) : sections du Lot 2 · GTA.
alter table public.parametrage_historique drop constraint if exists parametrage_historique_section_chk;
alter table public.parametrage_historique add constraint parametrage_historique_section_chk check (section in (
  'Entreprise', 'Cycles de travail', 'Majorations heures sup', 'Jours fériés & ponts', 'Services', 'Postes', 'Sites',
  'Types de documents', 'Catégories de tickets', 'Mutuelle & Prévoyance'
));
