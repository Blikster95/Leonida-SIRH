-- Étape 13 : cycle de travail de chaque salarié, dans la table centrale (« employees » = public.collaborateurs).
-- Les codes sont ceux paramétrés par la GTA dans public.gta_cycles_travail (migration 0010) :
--   35H           : Temps plein 35h, 0 RTT/an (alternants, stagiaires, CDD et CDI non-cadres standards) ;
--   39H           : Temps plein 39h, 10 RTT/an (CDI non-cadres en régime 39h) ;
--   FORFAIT_JOURS : forfait 218 jours, 12 RTT/an (cadres, managers et RH_ADMIN).
-- La GTA lit directement collaborateurs.cycle_travail ; aucune écriture dans les tables gta_*.
--
-- Rejouable : la colonne et son initialisation ne sont posées qu'une seule fois. Un cycle modifié ensuite
-- depuis la fiche salarié n'est jamais écrasé par un nouveau `npm run db:migrate`.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'collaborateurs' and column_name = 'cycle_travail'
  ) then
    alter table public.collaborateurs add column cycle_travail text not null default '35H';

    -- Initialisation des salariés existants (règles appliquées dans cet ordre, la première qui s'applique gagne).
    update public.collaborateurs c
       set cycle_travail = case
             -- 1. Alternance et stage : 35h.
             when c.type_contrat in ('Alternance', 'Stage') then '35H'
             -- 2. Cadres, managers et administrateurs RH : forfait jours.
             when c.niveau_classification ilike 'cadre%' or c.profil_acces in ('MANAGER', 'RH_ADMIN') then 'FORFAIT_JOURS'
             -- 3. CDI non-cadres des services opérationnels / support (IT, Ventes, Logistique) : 39h.
             when c.type_contrat = 'CDI' and c.code_service in ('IT', 'VENTES', 'LOG') then '39H'
             -- 4. Autres CDI, CDD et Freelance : 35h.
             else '35H'
           end;

    -- Seuls les codes paramétrés dans la GTA sont acceptés.
    alter table public.collaborateurs
      add constraint collaborateurs_cycle_travail_fkey
      foreign key (cycle_travail) references public.gta_cycles_travail (code) on update cascade;
  end if;
end $$;

create index if not exists collaborateurs_cycle_travail_idx on public.collaborateurs (cycle_travail);
