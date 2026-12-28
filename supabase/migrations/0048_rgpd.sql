-- Cybersécurité, étape 6 : RGPD. Rejouable.
--   1. Candidats : origine des données et information (art. 13 et 14), décision humaine (art. 22).
--   2. Conservation : anonymisation complète (comptes rendus, évaluations, traces et alertes compris).
--   3. Effacement (art. 17) d'un candidat ou d'un salarié sorti : base et fichiers, dans une seule transaction.
--   4. Accès direct à la base : RLS et droits de l'API Supabase.
--   5. Journal d'audit : trois actions de plus.
-- Les fichiers (CV, lettres, justificatifs) sont des colonnes bytea : les supprimer en base les supprime vraiment.

/* ---------- 1. Candidatures : origine, information, décision humaine ---------- */

alter table public.recrutement_candidatures add column if not exists origine_donnees text
  check (origine_donnees in ('CANDIDAT', 'TIERS'));
alter table public.recrutement_candidatures add column if not exists information_le date;
alter table public.recrutement_candidatures add column if not exists information_moyen text
  check (information_moyen in ('EMAIL', 'FORMULAIRE', 'ORAL', 'COURRIER'));
alter table public.recrutement_candidatures add column if not exists decision_validee_par integer
  references public.collaborateurs (id_collaborateur) on delete set null;
alter table public.recrutement_candidatures add column if not exists decision_validee_le timestamptz;
comment on column public.recrutement_candidatures.origine_donnees is
  'CANDIDAT : données fournies par la personne (art. 13). TIERS : obtenues autrement, cooptation ou recherche (art. 14).';
comment on column public.recrutement_candidatures.decision_validee_par is
  'Art. 22 : personne qui a examiné la candidature et validé la décision finale (retenue ou refusée).';

-- Reprise : seules les origines certaines sont déduites, les autres restent à renseigner.
update public.recrutement_candidatures set origine_donnees = case source when 'COOPTATION' then 'TIERS' else 'CANDIDAT' end
 where origine_donnees is null and source in ('COOPTATION', 'SITE_CARRIERE');

-- Aucune décision finale sans personne identifiée, quel que soit l'écran ou le script qui change l'étape. Déclencheur et
-- non contrainte : les décisions antérieures restent valables, et le départ du décideur ne bloque rien.
create or replace function public.recrutement_decision_humaine() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.statut in ('FINALISEE', 'REFUSEE') then
    if new.decision_validee_par is null or new.decision_validee_le is null then
      raise exception 'Décision finale refusée : validation humaine obligatoire (RGPD, art. 22)' using errcode = 'check_violation';
    end if;
  else
    new.decision_validee_par := null;
    new.decision_validee_le := null;
  end if;
  return new;
end $$;
drop trigger if exists recrutement_decision_humaine_maj on public.recrutement_candidatures;
create trigger recrutement_decision_humaine_maj before update on public.recrutement_candidatures
  for each row when (old.statut is distinct from new.statut) execute function public.recrutement_decision_humaine();
drop trigger if exists recrutement_decision_humaine_ajout on public.recrutement_candidatures;
create trigger recrutement_decision_humaine_ajout before insert on public.recrutement_candidatures
  for each row execute function public.recrutement_decision_humaine();

/* ---------- 2. Conservation : anonymisation complète ---------- */

-- Retire les données personnelles recopiées hors des fiches : alertes liées, textes libres et noms de fichiers de
-- l'historique. À appeler avant d'anonymiser ou de supprimer les fiches (les noms servent à retrouver les alertes).
create or replace function public.recrutement_effacer_traces(p_candidatures bigint[], p_cooptations bigint[]) returns void
language plpgsql set search_path = '' as $$
begin
  delete from public.alertes a
   where a.module = 'RECRUTEMENT'
     and ((substring(a.lien from '[?&]candidature=([0-9]{1,15})(?:&|$)'))::bigint = any (p_candidatures)
       or (substring(a.lien from '[?&]cooptation=([0-9]{1,15})(?:&|$)'))::bigint = any (p_cooptations));
  -- Alertes du salarié à l'origine d'une cooptation : leur lien ne porte pas de numéro, seul le texte cite la personne.
  delete from public.alertes a using public.recrutement_cooptations k
   where k.id = any (p_cooptations) and k.anonymisee_le is null
     and a.module = 'RECRUTEMENT' and a.id_destinataire = k.id_coopteur and a.lien like '%mes-cooptations%'
     and position(lower(k.candidat_prenom || ' ' || k.candidat_nom) in lower(a.corps)) > 0;
  update public.recrutement_historique h
     set commentaire = null,
         ancienne_valeur = case when h.action like '%DOCUMENT%' then null else h.ancienne_valeur end,
         nouvelle_valeur = case when h.action like '%DOCUMENT%' then null else h.nouvelle_valeur end
   where (h.objet = 'CANDIDATURE' and h.id_objet = any (p_candidatures))
      or (h.objet = 'COOPTATION' and h.id_objet = any (p_cooptations));
end $$;

-- Les traces d'export ne gardent plus le nom ou l'e-mail recherché.
update public.recrutement_historique set commentaire = (commentaire::jsonb - 'q')::text
 where objet = 'EXPORT' and commentaire like '{%"q":%}';

-- Remplace la version de la migration 0023.
create or replace function public.recrutement_anonymiser_cooptations() returns integer
language plpgsql set search_path = '' as $$
declare
  mois integer := coalesce((select (valeur #>> '{}')::integer from public.recrutement_parametres where cle = 'retention_mois'), 24);
  ids bigint[];
begin
  select coalesce(array_agg(id), '{}') into ids from public.recrutement_cooptations
   where anonymisee_le is null and dernier_contact_le < now() - make_interval(months => mois);
  if cardinality(ids) = 0 then return 0; end if;
  perform public.recrutement_effacer_traces('{}', ids);
  delete from public.recrutement_cv where id_cooptation = any (ids);
  update public.recrutement_cooptations
     set candidat_nom = 'Anonymisé', candidat_prenom = 'Anonymisé', candidat_email = 'anonymise-' || id || '@invalid',
         cle_nom = 'anonymise-' || id, candidat_telephone = null, candidat_linkedin = null, relation_precision = null,
         motivation = 'Anonymisée', commentaire = '', evaluation = null, motif_refus = null, message_coopteur = null,
         anonymisee_le = now()
   where id = any (ids);
  insert into public.recrutement_historique (objet, id_objet, action, commentaire)
  select 'COOPTATION', x, 'ANONYMISATION_RGPD', 'Durée de conservation de ' || mois || ' mois dépassée' from unnest(ids) x;
  return cardinality(ids);
end $$;

-- Remplace la version de la migration 0026. Toutes les étapes sont concernées : une candidature jamais clôturée ou
-- fusionnée n'est pas conservée sans limite.
create or replace function public.recrutement_anonymiser_candidatures() returns integer
language plpgsql set search_path = '' as $$
declare
  mois integer := coalesce((select (valeur #>> '{}')::integer from public.recrutement_parametres where cle = 'retention_candidatures_mois'), 24);
  ids bigint[];
begin
  select coalesce(array_agg(id), '{}') into ids from public.recrutement_candidatures
   where anonymisee_le is null and dernier_contact_le < now() - make_interval(months => mois);
  if cardinality(ids) = 0 then return 0; end if;
  perform public.recrutement_effacer_traces(ids, '{}');
  delete from public.recrutement_documents where id_candidature = any (ids);
  delete from public.recrutement_candidature_notes where id_candidature = any (ids);
  update public.recrutement_entretien_intervenants i set evaluation = null
    from public.recrutement_entretiens e where e.id = i.id_entretien and e.id_candidature = any (ids);
  update public.recrutement_entretiens set compte_rendu = null, lieu = '' where id_candidature = any (ids);
  update public.recrutement_candidatures
     set nom = 'Anonymisé', prenom = 'Candidat', email = 'anonymise-' || id || '@invalid', cle_nom = 'anonymise-' || id,
         telephone = null, linkedin = null, evaluation = null,
         motif_refus = case when motif_refus_code is null and statut = 'REFUSEE' then 'Anonymisé' end, anonymisee_le = now()
   where id = any (ids);
  insert into public.recrutement_historique (objet, id_objet, action, nouvelle_valeur)
  values ('CANDIDATURE', null, 'ANONYMISATION_RGPD', cardinality(ids) || ' candidature(s)');
  return cardinality(ids);
end $$;

/* ---------- 3. Effacement (art. 17) ---------- */

-- Tous les dossiers d'un candidat : même e-mail, puis cooptations liées et candidatures fusionnées, même sous une autre
-- adresse. Un homonyme n'est jamais inclus.
create or replace function public.rgpd_dossiers_candidat(p_email text, out candidatures bigint[], out cooptations bigint[])
language plpgsql stable set search_path = '' as $$
declare
  avant integer := -1;
begin
  select coalesce(array_agg(id), '{}') into candidatures from public.recrutement_candidatures
   where lower(email) = lower(btrim(p_email)) and anonymisee_le is null;
  select coalesce(array_agg(id), '{}') into cooptations from public.recrutement_cooptations
   where lower(candidat_email) = lower(btrim(p_email)) and anonymisee_le is null;
  while avant <> cardinality(candidatures) + cardinality(cooptations) loop
    avant := cardinality(candidatures) + cardinality(cooptations);
    select coalesce(array_agg(k.id), '{}') into candidatures from public.recrutement_candidatures k
     where k.id = any (candidatures) or k.fusionnee_dans = any (candidatures) or k.id_cooptation = any (cooptations)
        or k.id in (select x.fusionnee_dans from public.recrutement_candidatures x where x.id = any (candidatures))
        or k.id in (select c.id_candidature from public.recrutement_cooptations c where c.id = any (cooptations));
    select coalesce(array_agg(c.id), '{}') into cooptations from public.recrutement_cooptations c
     where c.id = any (cooptations) or c.id_candidature = any (candidatures)
        or c.id in (select k.id_cooptation from public.recrutement_candidatures k where k.id = any (candidatures));
  end loop;
end $$;

-- Supprime tous les dossiers d'un candidat. Documents, commentaires, entretiens et CV partent en cascade. Refus
-- (RGPD_RECRUTE) si la personne a été recrutée : ses données relèvent du contrat de travail (art. 17 §3 b).
create or replace function public.rgpd_effacer_candidat(p_email text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  d record;
  fichiers integer;
begin
  -- Aucun dépôt ni aucune fusion ne s'intercale entre le recensement et la suppression.
  lock table public.recrutement_candidatures, public.recrutement_cooptations in share row exclusive mode;
  select * into d from public.rgpd_dossiers_candidat(p_email);
  if cardinality(d.candidatures) + cardinality(d.cooptations) = 0 then
    raise exception 'RGPD_INTROUVABLE';
  end if;
  if exists (select 1 from public.recrutement_candidatures where id = any (d.candidatures) and statut = 'FINALISEE')
     or exists (select 1 from public.recrutement_cooptations where id = any (d.cooptations) and statut = 'RETENUE') then
    raise exception 'RGPD_RECRUTE';
  end if;
  select (select count(*) from public.recrutement_documents where id_candidature = any (d.candidatures))
       + (select count(*) from public.recrutement_cv where id_cooptation = any (d.cooptations)) into fichiers;
  perform public.recrutement_effacer_traces(d.candidatures, d.cooptations);
  delete from public.recrutement_historique
   where (objet = 'CANDIDATURE' and id_objet = any (d.candidatures)) or (objet = 'COOPTATION' and id_objet = any (d.cooptations));
  delete from public.recrutement_candidatures where id = any (d.candidatures);
  delete from public.recrutement_cooptations where id = any (d.cooptations);
  return jsonb_build_object('candidatures', to_jsonb(d.candidatures), 'cooptations', to_jsonb(d.cooptations), 'fichiers', fichiers);
end $$;

-- Une demande de recrutement survit au départ de son auteur : elle ne cite plus personne.
alter table public.recrutement_demandes alter column id_demandeur drop not null;
alter table public.recrutement_demandes alter column id_manager_equipe drop not null;

-- Supprime un salarié et tout ce qui s'y rattache. Interne : les conditions sont vérifiées par les deux appelants. Une
-- table inconnue qui le référence fait échouer l'ensemble, plutôt que de laisser un effacement partiel.
create or replace function public.rgpd_supprimer_salarie(p_id integer) returns void
language plpgsql set search_path = '' as $$
declare
  coops bigint[];
begin
  select coalesce(array_agg(id), '{}') into coops from public.recrutement_cooptations where id_coopteur = p_id;
  perform public.recrutement_effacer_traces('{}', coops);
  delete from public.recrutement_historique where objet = 'COOPTATION' and id_objet = any (coops);
  delete from public.recrutement_cooptations where id = any (coops);
  update public.recrutement_cooptations set message_envoye_par = null where message_envoye_par = p_id;
  delete from public.recrutement_entretien_intervenants where id_collaborateur = p_id;
  delete from public.recrutement_demandes where id_demandeur = p_id and statut = 'BROUILLON';
  update public.recrutement_demandes set id_demandeur = null where id_demandeur = p_id;
  update public.recrutement_demandes set id_manager_equipe = null where id_manager_equipe = p_id;
  -- Alertes reçues par d'autres à propos de ce salarié (liens vers ses pages de l'Administration du personnel).
  delete from public.alertes where lien ~ ('^/administration/[a-z-]+/' || p_id || '([/?#]|$)');
  -- Notifications automatiques citant son nom, et historique du Paramétrage (nom recopié).
  delete from public.alertes a using public.collaborateurs c
   where c.id_collaborateur = p_id and a.id_expediteur is null
     and position(lower(c.prenom || ' ' || c.nom) in lower(concat_ws(' ', a.intitule, a.corps))) > 0;
  update public.parametrage_historique set utilisateur_nom = 'Ancien salarié' where utilisateur_id = p_id;
  delete from public.adp_documents where matricule = p_id;
  update public.collaborateurs set id_manager = null where id_manager = p_id;
  delete from public.gta_transferts_cet where id_collaborateur = p_id;
  delete from public.gta_regularisations where id_collaborateur = p_id;
  delete from public.gta_demandes where id_collaborateur = p_id;
  delete from public.collaborateurs where id_collaborateur = p_id;
end $$;

-- Fin de la conservation d'un salarié : 3 ans après sa sortie (migration 0021) ; null tant qu'il est présent.
create or replace function public.rgpd_echeance_salarie(p_fin date) returns date
language sql stable set search_path = '' as $$
  select case when p_fin < (now() at time zone 'Europe/Paris')::date then (p_fin + interval '3 years')::date end
$$;

-- Effacement à la demande d'un salarié : refusé s'il est présent (RGPD_PRESENT) ou encore en période de conservation.
create or replace function public.rgpd_effacer_salarie(p_id integer) returns void
language plpgsql set search_path = '' as $$
declare
  fin date;
begin
  select date_fin_contrat into fin from public.collaborateurs where id_collaborateur = p_id for update;
  if not found then raise exception 'RGPD_INTROUVABLE'; end if;
  if public.rgpd_echeance_salarie(fin) is null then raise exception 'RGPD_PRESENT'; end if;
  if public.rgpd_echeance_salarie(fin) >= (now() at time zone 'Europe/Paris')::date then raise exception 'RGPD_CONSERVATION'; end if;
  perform public.rgpd_supprimer_salarie(p_id);
end $$;

-- Remplace la version de la migration 0029 : un salarié impossible à supprimer ne bloque plus la purge des autres.
create or replace function public.adp_purger_dossiers_expires() returns integer
language plpgsql set search_path = '' as $$
declare
  x integer;
  n integer := 0;
begin
  delete from public.adp_documents where statut = 'TELEVERSEMENT' and date_depot < now() - interval '24 hours';
  for x in select id_collaborateur from public.collaborateurs
            where public.rgpd_echeance_salarie(date_fin_contrat) < (now() at time zone 'Europe/Paris')::date loop
    begin
      perform public.rgpd_supprimer_salarie(x);
      n := n + 1;
    exception when foreign_key_violation then
      raise warning 'Purge RGPD : matricule % conservé, encore référencé par une autre table', x;
    end;
  end loop;
  return n;
end $$;

/* ---------- 4. Accès direct à la base ---------- */

-- L'application n'utilise jamais l'API Supabase. RLS active sans règle = aucune ligne pour anon et authenticated ; droits
-- retirés en plus, sur les tables d'aujourd'hui et sur celles que créeront les prochaines migrations.
do $$
declare
  t record;
begin
  for t in select c.oid::regclass as nom, c.relkind, c.relrowsecurity from pg_class c
            where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
              and pg_has_role(current_user, c.relowner, 'usage') loop
    if t.relkind in ('r', 'p') and not t.relrowsecurity then
      execute format('alter table %s enable row level security', t.nom);
    end if;
    execute format('revoke all on %s from public, anon, authenticated', t.nom);
  end loop;
end $$;
alter default privileges in schema public revoke all on tables from anon, authenticated;

revoke all on function public.recrutement_retrait_auto(), public.recrutement_decision_humaine(),
  public.recrutement_anonymiser_cooptations(), public.recrutement_anonymiser_candidatures(),
  public.recrutement_effacer_traces(bigint[], bigint[]), public.rgpd_dossiers_candidat(text), public.rgpd_effacer_candidat(text),
  public.rgpd_supprimer_salarie(integer), public.rgpd_echeance_salarie(date), public.rgpd_effacer_salarie(integer),
  public.adp_purger_dossiers_expires() from public, anon, authenticated;

/* ---------- 5. Journal d'audit : trois actions de plus ---------- */
-- Même liste que les migrations 0045 et 0047, pour que les rejouer reste possible.

alter table public.security_audit_logs drop constraint if exists security_audit_logs_action_chk;
alter table public.security_audit_logs add constraint security_audit_logs_action_chk check (action in (
  'LOGIN_SUCCESS', 'LOGIN_FAILED', 'ACCOUNT_LOCKED', 'LOGOUT_IDLE', 'PROXY_START', 'PROXY_STOP', 'PROXY_ACTION',
  'PASSWORD_CHANGED', 'TWO_FACTOR_ENABLED', 'TWO_FACTOR_DISABLED', 'SENSITIVE_FIELD_REVEAL', 'ROLE_CHANGED', 'EXPORT_AUDIT_CSV',
  'RGPD_EXPORT', 'RGPD_ERASURE', 'RGPD_PURGE', 'PAYROLL_VARIABLES_CHANGED', 'PAYROLL_PERIOD_VALIDATED',
  'PAYROLL_DSN_EXPORTED', 'EXPORT_DASHBOARD',
  'EMPLOYEE_CREATED', 'ACTIVATION_LINK_CREATED', 'ACTIVATION_LINK_REVOKED', 'ACCOUNT_ACTIVATED', 'EMPLOYEE_HIRE_CANCELLED', 'EMPLOYEE_EXIT_RECORDED', 'EMPLOYEE_EXIT_CANCELLED', 'EXPORT_MONTHLY_VARIABLES'
));
