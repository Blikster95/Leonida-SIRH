-- ADP : rattachements portés par la période de contrat (Manager, RH référent, RRH référent).
-- La période en vigueur recopie son manager dans public.collaborateurs.id_manager (table centrale lue par la GTA).
-- Idempotente : rejouée par scripts/migrate.mjs, elle ne remplit que les valeurs encore vides.

alter table public.adp_periodes_contrat
  add column if not exists manager_id integer references public.collaborateurs (id_collaborateur) on delete set null,
  add column if not exists rh_referent_id integer references public.collaborateurs (id_collaborateur) on delete set null,
  add column if not exists rrh_referent_id integer references public.collaborateurs (id_collaborateur) on delete set null;

create index if not exists adp_periodes_contrat_manager_idx on public.adp_periodes_contrat (manager_id);
create index if not exists adp_periodes_contrat_rh_referent_idx on public.adp_periodes_contrat (rh_referent_id);
create index if not exists adp_periodes_contrat_rrh_referent_idx on public.adp_periodes_contrat (rrh_referent_id);

-- Garde-fous : un salarié n'est jamais son propre RH / RRH référent.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'adp_periodes_referents_chk') then
    alter table public.adp_periodes_contrat
      add constraint adp_periodes_referents_chk
      check ((rh_referent_id is null or rh_referent_id <> id_collaborateur)
         and (rrh_referent_id is null or rrh_referent_id <> id_collaborateur));
  end if;
end $$;

-- Initialisation une seule fois (marqueur : aucune période n'a encore de référent RH).
do $$
begin
  if exists (select 1 from public.adp_periodes_contrat where rh_referent_id is not null or rrh_referent_id is not null) then
    return;
  end if;

  -- 1. Manager : celui déjà rattaché au salarié dans la table centrale (vide s'il n'en a pas).
  update public.adp_periodes_contrat p
     set manager_id = c.id_manager
    from public.collaborateurs c
   where c.id_collaborateur = p.id_collaborateur
     and p.manager_id is null
     and c.id_manager is not null
     and c.id_manager <> c.id_collaborateur;

  -- 2. RH référent : salariés répartis aléatoirement et à parts égales entre les gestionnaires
  --    « Gestionnaire administration du personnel » présents du service RH (jamais soi-même).
  with gestionnaires as (
    select id_collaborateur as id, row_number() over (order by id_collaborateur) - 1 as rang, count(*) over () as nb
      from public.collaborateurs
     where code_service = 'RH'
       and lower(intitule_poste) = 'gestionnaire administration du personnel'
       and (date_fin_contrat is null or date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)
  ),
  salaries as (
    select s.id_collaborateur, (row_number() over (order by random()) - 1) as tirage
      from public.collaborateurs s
     where exists (select 1 from public.adp_periodes_contrat p where p.id_collaborateur = s.id_collaborateur)
  ),
  choix as (
    select s.id_collaborateur,
           coalesce(
             (select g.id from gestionnaires g where g.rang = s.tirage % g.nb and g.id <> s.id_collaborateur),
             (select g.id from gestionnaires g where g.id <> s.id_collaborateur order by g.rang limit 1)
           ) as id_rh
      from salaries s
  )
  update public.adp_periodes_contrat p
     set rh_referent_id = choix.id_rh
    from choix
   where choix.id_collaborateur = p.id_collaborateur
     and p.rh_referent_id is null;

  -- 3. RRH référent : l'unique « Responsable administration du personnel » (à défaut « Responsable RH » / RRH)
  --    présent du service RH, pour tous les salariés sauf lui-même.
  update public.adp_periodes_contrat p
     set rrh_referent_id = r.id_collaborateur
    from (select id_collaborateur
            from public.collaborateurs
           where code_service = 'RH'
             and (lower(intitule_poste) in ('responsable administration du personnel', 'responsable rh', 'rrh')
                  or intitule_poste ~* '\mRRH\M')
             and (date_fin_contrat is null or date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)
           order by (lower(intitule_poste) = 'responsable administration du personnel') desc, id_collaborateur
           limit 1) r
   where p.rrh_referent_id is null
     and p.id_collaborateur <> r.id_collaborateur;
end $$;
