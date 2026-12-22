-- GTA : annulation partielle d'une absence validée.
-- jours_cibles null = annulation de toute la demande ; liste de dates = seuls ces jours ouvrés sont retirés.
-- Acceptée en mode partiel : la demande d'origine garde son identifiant et devient la première période restante ;
-- des jours retirés au milieu créent une demande VALIDEE par période suivante.
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations.

alter table public.gta_annulations add column if not exists jours_cibles date[];

alter table public.gta_annulations drop constraint if exists gta_annulations_jours_cibles_chk;
alter table public.gta_annulations add constraint gta_annulations_jours_cibles_chk
  check (jours_cibles is null or (cardinality(jours_cibles) between 1 and 366 and array_position(jours_cibles, null) is null));
