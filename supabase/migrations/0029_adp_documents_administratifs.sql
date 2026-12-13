-- ADP : documents administratifs déposés par le salarié (« Mon dossier ») ou par le RH (« Dossier personnel »).
-- Stockage : comme la messagerie, le projet ne passe que par PostgreSQL (aucun client Supabase Storage).
-- Le « bucket » des documents salariés est la table adp_documents_morceaux : fichier découpé en morceaux de 512 Kio,
-- 10 Mo au plus par pièce (contrainte sur taille_octets, contrôlée aussi à chaque morceau et à la finalisation).
-- Idempotente : rejouée par scripts/migrate.mjs.

create table if not exists public.adp_documents (
  id               bigint generated always as identity primary key,
  matricule        integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  categorie        text not null,
  libelle_autre    text,
  nom_fichier      text not null,
  type_mime        text not null,
  -- Chemin logique dans le bucket « adp-documents » : adp-documents/<matricule>/<id>/<nom du fichier>.
  url_fichier      text,
  taille_octets    integer not null,
  message_salarie  text,
  -- TELEVERSEMENT : envoi en cours, invisible ; EN_ATTENTE (de vérification), VALIDE, REFUSE.
  statut           text not null default 'TELEVERSEMENT',
  motif_refus      text,
  date_depot       timestamptz not null default now(),
  date_validation  timestamptz,
  date_refus       timestamptz,
  depose_par       integer references public.collaborateurs (id_collaborateur) on delete set null,
  traite_par       integer references public.collaborateurs (id_collaborateur) on delete set null,
  constraint adp_documents_categorie_chk check (categorie in ('IDENTITE', 'RIB', 'SECURITE_SOCIALE', 'DOMICILE', 'TRANSPORT', 'AUTRE')),
  -- coalesce : un CHECK évalué à NULL passe, il faut donc rejeter explicitement un libellé / motif absent.
  constraint adp_documents_autre_chk check (
    (categorie = 'AUTRE' and coalesce(char_length(libelle_autre), 0) between 1 and 120) or (categorie <> 'AUTRE' and libelle_autre is null)),
  constraint adp_documents_fichier_chk check (char_length(nom_fichier) between 1 and 200),
  constraint adp_documents_type_chk check (type_mime in ('application/pdf', 'image/jpeg', 'image/png')),
  constraint adp_documents_taille_chk check (taille_octets between 1 and 10485760),
  constraint adp_documents_message_chk check (message_salarie is null or char_length(message_salarie) between 1 and 1000),
  constraint adp_documents_statut_chk check (statut in ('TELEVERSEMENT', 'EN_ATTENTE', 'VALIDE', 'REFUSE')),
  constraint adp_documents_valide_chk check (statut <> 'VALIDE' or date_validation is not null),
  constraint adp_documents_refus_chk check (
    statut <> 'REFUSE' or (date_refus is not null and coalesce(char_length(motif_refus), 0) between 1 and 1000))
);

-- Contraintes resserrées (rejeu sur une table déjà créée).
alter table public.adp_documents drop constraint if exists adp_documents_autre_chk;
alter table public.adp_documents add constraint adp_documents_autre_chk check (
  (categorie = 'AUTRE' and coalesce(char_length(libelle_autre), 0) between 1 and 120) or (categorie <> 'AUTRE' and libelle_autre is null));
alter table public.adp_documents drop constraint if exists adp_documents_refus_chk;
alter table public.adp_documents add constraint adp_documents_refus_chk check (
  statut <> 'REFUSE' or (date_refus is not null and coalesce(char_length(motif_refus), 0) between 1 and 1000));

create index if not exists adp_documents_matricule_idx on public.adp_documents (matricule, date_depot desc);

create table if not exists public.adp_documents_morceaux (
  id_document bigint not null references public.adp_documents (id) on delete cascade,
  rang        integer not null check (rang >= 0),
  contenu     bytea not null check (octet_length(contenu) between 1 and 524288),
  primary key (id_document, rang)
);

alter table public.adp_documents enable row level security;
revoke all on public.adp_documents from anon, authenticated;
alter table public.adp_documents_morceaux enable row level security;
revoke all on public.adp_documents_morceaux from anon, authenticated;

-- Rétention : la purge à 3 ans après la sortie supprime aussi, explicitement, les documents administratifs
-- (et leurs fichiers) ; les envois jamais terminés depuis plus de 24 h sont effacés au passage.
create or replace function public.adp_purger_dossiers_expires() returns integer
language plpgsql as $$
declare
  ids integer[];
begin
  delete from public.adp_documents where statut = 'TELEVERSEMENT' and date_depot < now() - interval '24 hours';
  select coalesce(array_agg(id_collaborateur), '{}') into ids
    from public.collaborateurs
   where date_fin_contrat is not null
     and date_fin_contrat + interval '3 years' < (now() at time zone 'Europe/Paris')::date;
  if cardinality(ids) = 0 then
    return 0;
  end if;
  -- Documents administratifs du salarié et leurs fichiers (morceaux supprimés en cascade).
  delete from public.adp_documents where matricule = any (ids);
  -- Références sans suppression en cascade : rattachements hiérarchiques et historique GTA.
  update public.collaborateurs set id_manager = null where id_manager = any (ids) and not (id_collaborateur = any (ids));
  delete from public.gta_regularisations where id_collaborateur = any (ids);
  delete from public.gta_demandes where id_collaborateur = any (ids);
  delete from public.collaborateurs where id_collaborateur = any (ids);
  return cardinality(ids);
end $$;

revoke all on function public.adp_purger_dossiers_expires() from public, anon, authenticated;
