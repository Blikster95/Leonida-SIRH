-- ADP : demandes de documents du service RH au salarié (Communication > Suivi document → Mon dossier > Mes documents).
-- Le fichier joint par le salarié est un document administratif ordinaire (adp_documents + adp_documents_morceaux :
-- 10 Mo au plus, signature contrôlée), rattaché à la demande par id_document ; fichier_url / nom / taille en sont la copie.
-- Pastilles orange du menu : vue générique public.pastilles_menu (id_collaborateur, href, nombre) lue par le socle.
-- Idempotente : rejouée par scripts/migrate.mjs.

create table if not exists public.adp_demandes_documents (
  id               bigint generated always as identity primary key,
  salarie_id       integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  demandeur_id     integer references public.collaborateurs (id_collaborateur) on delete set null,
  -- Type de document actif du Paramétrage > Administration du personnel > Types de documents.
  type_document_code text not null references public.param_adp_types_documents (code) on update cascade,
  libelle_autre    text,
  instructions     text,
  reponse_salarie  text,
  id_document      bigint references public.adp_documents (id) on delete set null,
  fichier_url      text,
  fichier_nom      text,
  fichier_taille   integer,
  -- EN_ATTENTE (du salarié), DEPOSE (à vérifier par le RH), VALIDE, REFUSE (le salarié peut répondre à nouveau).
  statut           text not null default 'EN_ATTENTE',
  motif_refus      text,
  date_depot       timestamptz,
  date_traitement  timestamptz,
  traite_par       integer references public.collaborateurs (id_collaborateur) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint adp_demandes_documents_statut_chk check (statut in ('EN_ATTENTE', 'DEPOSE', 'VALIDE', 'REFUSE')),
  constraint adp_demandes_documents_autre_chk check (
    (type_document_code = 'AUTRE' and coalesce(char_length(libelle_autre), 0) between 1 and 120)
    or (type_document_code <> 'AUTRE' and libelle_autre is null)),
  constraint adp_demandes_documents_instructions_chk check (instructions is null or char_length(instructions) between 1 and 1000),
  constraint adp_demandes_documents_reponse_chk check (reponse_salarie is null or char_length(reponse_salarie) between 1 and 1000),
  constraint adp_demandes_documents_taille_chk check (fichier_taille is null or fichier_taille between 1 and 10485760),
  constraint adp_demandes_documents_nom_chk check (fichier_nom is null or char_length(fichier_nom) between 1 and 200),
  -- Un dépôt porte au moins une réponse écrite ou un fichier.
  constraint adp_demandes_documents_depot_chk check (
    statut = 'EN_ATTENTE' or (date_depot is not null and (reponse_salarie is not null or fichier_nom is not null))),
  constraint adp_demandes_documents_refus_chk check (
    statut <> 'REFUSE' or (date_traitement is not null and coalesce(char_length(motif_refus), 0) between 1 and 1000)),
  constraint adp_demandes_documents_valide_chk check (statut <> 'VALIDE' or date_traitement is not null)
);

create index if not exists adp_demandes_documents_salarie_idx on public.adp_demandes_documents (salarie_id, statut);
create index if not exists adp_demandes_documents_statut_idx on public.adp_demandes_documents (statut, updated_at desc);
create index if not exists adp_demandes_documents_document_idx on public.adp_demandes_documents (id_document);

alter table public.adp_demandes_documents enable row level security;
revoke all on public.adp_demandes_documents from anon, authenticated;

-- Pastilles orange du menu latéral, par utilisateur et par entrée de menu (href) :
--   « Mon dossier » : demandes en attente de réponse du salarié ;
--   « Communication » : demandes déposées à vérifier, pour le demandeur et les RH / RRH référents du salarié.
create or replace view public.pastilles_menu as
select d.salarie_id as id_collaborateur, '/administration/mon-dossier'::text as href, count(*)::int as nombre
  from public.adp_demandes_documents d
 where d.statut = 'EN_ATTENTE'
 group by d.salarie_id
union all
select r.id as id_collaborateur, '/communication'::text as href, count(distinct d.id)::int as nombre
  from public.adp_demandes_documents d
  left join lateral (
    select x.rh_referent_id, x.rrh_referent_id from public.adp_periodes_contrat x, (select (now() at time zone 'Europe/Paris')::date as jour) j
     where x.id_collaborateur = d.salarie_id
     order by (x.date_debut <= j.jour) desc, case when x.date_debut <= j.jour then x.date_debut end desc nulls last, x.date_debut, x.id desc
     limit 1) p on true
  cross join lateral unnest(array[d.demandeur_id, p.rh_referent_id, p.rrh_referent_id]) as r(id)
 where d.statut = 'DEPOSE' and r.id is not null and r.id <> d.salarie_id
 group by r.id;

revoke all on public.pastilles_menu from anon, authenticated;
