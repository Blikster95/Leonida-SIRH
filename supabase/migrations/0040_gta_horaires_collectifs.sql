-- GTA : horaire collectif et forfait annuel de référence des cycles de travail (public.gta_cycles_travail).
--   - heure_debut / heure_fin / pause_dejeuner_min : horaire collectif affiché au salarié (sans objet en forfait jours) ;
--   - plage_fixe_debut / plage_fixe_fin : présence obligatoire, facultative ;
--   - jours_forfait_annuel : jours travaillés par an d'un forfait jours, base du calcul annuel des JDR
--     (src/modules/gta/donnees/reglesRepos.ts), à la place du nombre fixe rtt_annuels.
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations. Les valeurs par défaut ne sont posées qu'à la
-- création des colonnes : un horaire modifié ou vidé ensuite depuis l'interface n'est jamais écrasé.
-- Aucune contrainte ne lie ces colonnes à est_forfait_jours : le module Paramétrage, qui modifie cette case,
-- ne connaît pas encore ces champs et serait bloqué. L'application ignore les champs sans objet.

do $$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'gta_cycles_travail' and column_name = 'jours_forfait_annuel') then
    alter table public.gta_cycles_travail
      add column heure_debut          time,
      add column heure_fin            time,
      add column pause_dejeuner_min   integer not null default 60,
      add column plage_fixe_debut     time,
      add column plage_fixe_fin       time,
      add column jours_forfait_annuel integer;

    update public.gta_cycles_travail set heure_debut = '09:00', heure_fin = '17:00' where code = '35H';
    update public.gta_cycles_travail set heure_debut = '08:30', heure_fin = '17:30' where code = '39H';
    update public.gta_cycles_travail set jours_forfait_annuel = 218 where est_forfait_jours;
  end if;
end $$;

alter table public.gta_cycles_travail drop constraint if exists gta_cycles_horaire_chk;
alter table public.gta_cycles_travail add constraint gta_cycles_horaire_chk
  check ((heure_debut is null) = (heure_fin is null) and (heure_debut is null or heure_debut < heure_fin));
alter table public.gta_cycles_travail drop constraint if exists gta_cycles_plage_fixe_chk;
alter table public.gta_cycles_travail add constraint gta_cycles_plage_fixe_chk
  check ((plage_fixe_debut is null) = (plage_fixe_fin is null) and (plage_fixe_debut is null or plage_fixe_debut < plage_fixe_fin));
alter table public.gta_cycles_travail drop constraint if exists gta_cycles_pause_chk;
alter table public.gta_cycles_travail add constraint gta_cycles_pause_chk check (pause_dejeuner_min between 0 and 240);
alter table public.gta_cycles_travail drop constraint if exists gta_cycles_forfait_annuel_chk;
alter table public.gta_cycles_travail add constraint gta_cycles_forfait_annuel_chk
  check (jours_forfait_annuel is null or jours_forfait_annuel between 1 and 235);
