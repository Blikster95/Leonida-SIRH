-- Étape 16 : ADP, avenants au contrat (service RH et RH_ADMIN).

-- Un avenant clôt la période en cours la veille de sa date d'effet, y compris pour un CDI :
-- la date de fin d'une période CDI devient possible (elle reste non saisissable dans le formulaire).
alter table public.adp_periodes_contrat drop constraint if exists adp_periodes_cdi_sans_fin_chk;

-- Lieu / site d'affectation (avenant « Mobilité géographique / lieu de travail »).
alter table public.adp_periodes_contrat add column if not exists lieu_travail text;
alter table public.collaborateurs add column if not exists lieu_travail text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'adp_periodes_lieu_travail_chk') then
    alter table public.adp_periodes_contrat add constraint adp_periodes_lieu_travail_chk
      check (lieu_travail is null or char_length(lieu_travail) between 1 and 120);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'collaborateurs_lieu_travail_chk') then
    alter table public.collaborateurs add constraint collaborateurs_lieu_travail_chk
      check (lieu_travail is null or char_length(lieu_travail) between 1 and 120);
  end if;
end $$;

-- Motif de l'avenant qui a ouvert la période (null pour les autres périodes) : la suppression de cette période
-- rend à la période précédente la date de fin qu'elle avait avant l'avenant.
alter table public.adp_periodes_contrat add column if not exists avenant_motif text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'adp_periodes_avenant_motif_chk') then
    alter table public.adp_periodes_contrat add constraint adp_periodes_avenant_motif_chk
      check (avenant_motif is null or avenant_motif in ('CYCLE', 'REMUNERATION', 'CATEGORIE', 'POSTE', 'SERVICE', 'LIEU'));
  end if;
end $$;