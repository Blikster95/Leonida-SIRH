-- Étape 60 : module Parcours, embauche d'un salarié (lot 1).
-- Uniquement additive et rejouable (`npm run db:migrate` réapplique toutes les migrations).

-- 1. Matricules : suivant le plus élevé, jamais réutilisé, même après l'annulation d'une embauche.
create sequence if not exists public.collaborateurs_matricule_seq as integer;
revoke all on sequence public.collaborateurs_matricule_seq from anon, authenticated;

-- Verrou tenu jusqu'à la fin de la transaction : les créations passent une par une, donc deux RH obtiennent deux matricules et deux
-- e-mails différents. La comparaison au plus élevé couvre les fiches ajoutées sans passer par ici (import initial).
create or replace function public.parcours_prochain_matricule() returns integer
language plpgsql set search_path = '' as $$
declare
  plus_haut integer;
  numero integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('collaborateurs_matricule'));
  select coalesce(max(id_collaborateur), 0) into plus_haut from public.collaborateurs;
  numero := pg_catalog.nextval('public.collaborateurs_matricule_seq');
  if numero <= plus_haut then
    numero := pg_catalog.setval('public.collaborateurs_matricule_seq', plus_haut + 1);
  end if;
  return numero;
end $$;

-- Départ après le plus élevé dès maintenant : un matricule purgé plus tard ne sera pas redonné. Un rejeu ne revient jamais en arrière.
select pg_catalog.setval('public.collaborateurs_matricule_seq', greatest(s.last_value, m.plus_haut), s.is_called or m.plus_haut >= s.last_value)
  from public.collaborateurs_matricule_seq s, (select coalesce(max(id_collaborateur), 0) as plus_haut from public.collaborateurs) m;

-- 2. Un e-mail (identifiant de connexion) par salarié, sans tenir compte des majuscules.
create unique index if not exists collaborateurs_email_minuscules_uidx on public.collaborateurs (lower(email));

-- 3. Embauches préparées dans le module Parcours : une par fiche créée.
create table if not exists public.parcours_embauches (
  id               bigint generated always as identity primary key,
  id_collaborateur integer not null unique references public.collaborateurs (id_collaborateur) on delete cascade,
  -- Candidature d'origine (lot 2), vide hors Recrutement. Sans clé étrangère : un module ne dépend que de la table centrale.
  id_candidature   bigint unique check (id_candidature > 0),
  -- Date d'arrivée prévue à la création ; la date en vigueur est toujours collaborateurs.date_embauche.
  date_initiale    date not null,
  cree_par         integer references public.collaborateurs (id_collaborateur) on delete set null,
  cree_le          timestamptz not null default now(),
  -- Dernier report de l'arrivée.
  reporte_par      integer references public.collaborateurs (id_collaborateur) on delete set null,
  reporte_le       timestamptz
);
create index if not exists parcours_embauches_cree_par_idx on public.parcours_embauches (cree_par);
create index if not exists parcours_embauches_reporte_par_idx on public.parcours_embauches (reporte_par);
alter table public.parcours_embauches enable row level security;
revoke all on public.parcours_embauches from anon, authenticated;

-- 4. Annulation d'une embauche, jusqu'à la veille de l'arrivée : la fiche et tout ce qui en dépend disparaissent, la candidature reste.
-- Plus restreinte que `rgpd_supprimer_salarie`, qui efface aussi les notifications citant le même nom : elles pourraient être celles
-- d'un homonyme en poste. Toute donnée inattendue d'un autre module bloque la suppression (clé étrangère) au lieu de disparaître.
create or replace function public.parcours_annuler_embauche(p_id integer) returns void
language plpgsql set search_path = '' as $$
declare
  arrivee date;
begin
  select c.date_embauche into arrivee
    from public.collaborateurs c join public.parcours_embauches e using (id_collaborateur)
   where c.id_collaborateur = p_id for update of c;
  if not found then raise exception 'EMBAUCHE_INTROUVABLE'; end if;
  if arrivee <= (now() at time zone 'Europe/Paris')::date then raise exception 'EMBAUCHE_COMMENCEE'; end if;
  if exists (select 1 from public.collaborateurs where id_manager = p_id and id_collaborateur <> p_id)
     or exists (select 1 from public.adp_periodes_contrat
                 where id_collaborateur <> p_id and p_id in (manager_id, rh_referent_id, rrh_referent_id)) then
    raise exception 'EMBAUCHE_RATTACHEMENTS';
  end if;
  delete from public.alertes where lien ~ ('^/administration/[a-z-]+/' || p_id || '([/?#]|$)');
  -- Compteurs de départ saisis d'avance par le service RH.
  delete from public.gta_regularisations where id_collaborateur = p_id;
  -- Le nettoyage de la Formation (migration 0058) remplace le nom du salarié supprimé dans les textes : sans nom, il laisse un homonyme intact.
  update public.collaborateurs set nom = 'EMBAUCHE ANNULEE', prenom = p_id::text where id_collaborateur = p_id;
  delete from public.collaborateurs where id_collaborateur = p_id;
end $$;

revoke all on function public.parcours_prochain_matricule(), public.parcours_annuler_embauche(integer) from public, anon, authenticated;
