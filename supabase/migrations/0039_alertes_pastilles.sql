-- Pastilles orange du menu latéral et des sous-onglets = notifications du bandeau du haut (source unique).
-- Une alerte « pastille » (action attendue : ticket, document, demande de document) non lue compte pour le chemin de
-- son lien ; la lire (bulle, Mes échanges, ou ouverture de l'élément) la retire à la fois du bandeau et des pastilles.
-- Remplace la vue public.pastilles_menu (0037-0038) et le suivi de lecture par table métier, devenus inutiles.
-- Idempotente : rejouée par scripts/migrate.mjs.

alter table public.alertes add column if not exists pastille boolean not null default false;

create index if not exists alertes_pastilles_idx on public.alertes (id_destinataire)
  where pastille and not lu and deleted_at is null;

-- Reprise : notifications déjà émises par les flux tickets et documents vers les écrans actuels.
update public.alertes set pastille = true
 where not pastille and module = 'ADP' and niveau <> 'VERT'
   and (lien like '/communication/tickets/%' or lien like '/communication/documents%'
        or lien like '/mes-echanges/tickets/%' or lien = '/administration/mon-dossier?onglet=documents');

drop view if exists public.pastilles_menu;
alter table public.adp_tickets drop column if exists lu_salarie_le;
alter table public.adp_documents drop column if exists refus_vu_le;
do $$
begin
  if to_regclass('public.adp_demandes_documents') is not null then
    alter table public.adp_demandes_documents drop column if exists refus_vu_le;
  end if;
end $$;
