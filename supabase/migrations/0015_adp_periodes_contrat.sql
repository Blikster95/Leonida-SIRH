-- Étape 15 : ADP, gestion des contrats par périodes (réservée au service RH et aux RH_ADMIN).

-- Référentiel des intitulés de poste par service (menu déroulant filtré par service).
create table if not exists public.adp_postes (
  code_service text not null,
  intitule     text not null check (char_length(intitule) between 1 and 120),
  primary key (code_service, intitule)
);
insert into public.adp_postes (code_service, intitule)
select distinct code_service, intitule_poste from public.collaborateurs
on conflict do nothing;

-- Périodes contractuelles d'un salarié (le numéro affiché est l'ordre chronologique, il n'est pas stocké).
create table if not exists public.adp_periodes_contrat (
  id                   bigint generated always as identity primary key,
  id_collaborateur     integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  type_contrat         text not null check (type_contrat in ('CDI', 'CDD', 'Alternance', 'Stage')),
  date_debut           date not null,
  date_fin             date,
  code_service         text not null,
  intitule_poste       text not null check (char_length(intitule_poste) between 1 and 120),
  categorie            text not null check (categorie in ('EMPLOYE', 'TAM', 'CADRE')),
  statut_cadre         text not null check (statut_cadre in ('CADRE', 'NON_CADRE')),
  cycle_travail        text not null references public.gta_cycles_travail (code) on update cascade,
  etp                  numeric(3, 2) check (etp > 0 and etp <= 1),
  salaire_brut         numeric(10, 2) check (salaire_brut >= 0),
  -- Fin de période d'essai prévisionnelle (date de début + 2, 3 ou 4 mois selon la catégorie).
  -- essai_conserve : reprise telle quelle d'une embauche initiale (passage en CDI), sans recalcul.
  essai_fin_prevue     date,
  essai_conserve       boolean not null default false,
  essai_fin_manuelle   date,
  essai_renouvelable   boolean not null default false,
  anciennete_manuelle  date,
  modifie_le           timestamptz not null default now(),
  constraint adp_periodes_cdi_sans_fin_chk check (type_contrat <> 'CDI' or date_fin is null),
  constraint adp_periodes_dates_chk check (date_fin is null or date_fin >= date_debut)
);
create index if not exists adp_periodes_collaborateur_idx on public.adp_periodes_contrat (id_collaborateur, date_debut);

-- Champs synchronisés dans la table centrale : statut cadre et date d'ancienneté qui fait foi
-- (manuelle si renseignée, sinon date d'embauche ; null = date d'embauche).
alter table public.collaborateurs add column if not exists statut_cadre text;
alter table public.collaborateurs add column if not exists date_anciennete date;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'collaborateurs_statut_cadre_chk') then
    alter table public.collaborateurs add constraint collaborateurs_statut_cadre_chk
      check (statut_cadre is null or statut_cadre in ('CADRE', 'NON_CADRE'));
  end if;
end $$;
update public.collaborateurs
   set statut_cadre = case when niveau_classification ilike 'cadre%' then 'CADRE' else 'NON_CADRE' end
 where statut_cadre is null;

-- Données initiales : une période par salarié sous contrat CDI, CDD, Alternance ou Stage (pas les Freelance),
-- une seule fois (aucune période existante pour ce salarié).
insert into public.adp_periodes_contrat (id_collaborateur, type_contrat, date_debut, date_fin, code_service, intitule_poste,
                                         categorie, statut_cadre, cycle_travail, etp, salaire_brut, essai_fin_prevue)
select c.id_collaborateur, c.type_contrat, c.date_embauche,
       case when c.type_contrat = 'CDI' then null else c.date_fin_contrat end,
       c.code_service, c.intitule_poste,
       case when c.niveau_classification ilike 'cadre%' then 'CADRE' else 'EMPLOYE' end,
       case when c.niveau_classification ilike 'cadre%' then 'CADRE' else 'NON_CADRE' end,
       c.cycle_travail, c.taux_temps_travail, c.salaire_brut_mensuel,
       (c.date_embauche + case when c.niveau_classification ilike 'cadre%' then interval '4 months' else interval '2 months' end)::date
  from public.collaborateurs c
 where c.type_contrat in ('CDI', 'CDD', 'Alternance', 'Stage')
   and not exists (select 1 from public.adp_periodes_contrat p where p.id_collaborateur = c.id_collaborateur);

alter table public.adp_postes enable row level security;
alter table public.adp_periodes_contrat enable row level security;
revoke all on public.adp_postes, public.adp_periodes_contrat from anon, authenticated;
