-- Pastilles orange « action attendue » : tickets RH, documents spontanés et refus, en plus des demandes de documents (0037).
-- Suivi de lecture : réponse RH lue par le salarié (adp_tickets.lu_salarie_le), refus consulté (refus_vu_le).
-- La vue public.pastilles_menu (id_collaborateur, href, nombre) donne une ligne par sous-onglet : le menu latéral
-- additionne les lignes d'une entrée (href égal ou sous-chemin), sauf « Mes échanges » qui garde sa pastille de tickets à part.
-- Idempotente : rejouée par scripts/migrate.mjs.

alter table public.adp_tickets add column if not exists lu_salarie_le timestamptz;
alter table public.adp_demandes_documents add column if not exists refus_vu_le timestamptz;
alter table public.adp_documents add column if not exists refus_vu_le timestamptz;

-- Historique existant considéré comme lu / consulté : seules les nouvelles réponses et les nouveaux refus s'affichent.
update public.adp_tickets set lu_salarie_le = now() where lu_salarie_le is null;
update public.adp_demandes_documents set refus_vu_le = now() where statut = 'REFUSE' and refus_vu_le is null;
update public.adp_documents set refus_vu_le = now() where statut = 'REFUSE' and refus_vu_le is null;

create or replace view public.pastilles_menu as
with periode as (
  -- RH référent et RRH référent de la période de contrat en vigueur (à défaut, la prochaine à venir) de chaque salarié.
  select c.id_collaborateur, p.rh_referent_id, p.rrh_referent_id
    from public.collaborateurs c
    left join lateral (
      select x.rh_referent_id, x.rrh_referent_id from public.adp_periodes_contrat x, (select (now() at time zone 'Europe/Paris')::date as jour) j
       where x.id_collaborateur = c.id_collaborateur
       order by (x.date_debut <= j.jour) desc, case when x.date_debut <= j.jour then x.date_debut end desc nulls last, x.date_debut, x.id desc
       limit 1) p on true
),
-- Salarié : demandes en attente de sa réponse, refus non encore consultés (demandes et dépôts spontanés).
mon_dossier as (
  select q.salarie_id as id, 'D' || q.id as cle from public.adp_demandes_documents q
   where q.statut = 'EN_ATTENTE' or (q.statut = 'REFUSE' and q.refus_vu_le is null)
  union all
  select d.matricule, 'F' || d.id from public.adp_documents d
   where d.statut = 'REFUSE' and d.refus_vu_le is null
     and not exists (select 1 from public.adp_demandes_documents q where q.id_document = d.id)
),
-- RH : réponses aux demandes (demandeur et référents) et dépôts spontanés à vérifier (référents).
suivi_documents as (
  select r.id, 'D' || q.id as cle
    from public.adp_demandes_documents q
    join periode p on p.id_collaborateur = q.salarie_id
   cross join lateral unnest(array[q.demandeur_id, p.rh_referent_id, p.rrh_referent_id]) as r(id)
   where q.statut = 'DEPOSE' and r.id is not null and r.id <> q.salarie_id
  union
  select r.id, 'F' || d.id
    from public.adp_documents d
    join periode p on p.id_collaborateur = d.matricule
   cross join lateral unnest(array[p.rh_referent_id, p.rrh_referent_id]) as r(id)
   where d.statut = 'EN_ATTENTE' and d.depose_par = d.matricule and r.id is not null and r.id <> d.matricule
     and not exists (select 1 from public.adp_demandes_documents q where q.id_document = d.id)
),
-- RH : tickets dont le dernier message vient du salarié (nouveau ticket ou nouvelle réponse), pour ses référents.
suivi_tickets as (
  select distinct r.id, t.id as cle
    from public.adp_tickets t
    join periode p on p.id_collaborateur = t.matricule_salarie
   cross join lateral unnest(array[p.rh_referent_id, p.rrh_referent_id]) as r(id)
   where t.statut in ('OUVERT', 'EN_COURS') and r.id is not null and r.id <> t.matricule_salarie
),
-- Salarié : tickets avec une réponse du service RH postée depuis sa dernière lecture.
mes_tickets as (
  select t.matricule_salarie as id, t.id as cle
    from public.adp_tickets t
   where exists (select 1 from public.adp_tickets_messages m
                  where m.id_ticket = t.id and m.auteur is distinct from t.matricule_salarie
                    and m.date_envoi > coalesce(t.lu_salarie_le, '-infinity'::timestamptz))
)
select id as id_collaborateur, '/administration/mon-dossier'::text as href, count(*)::int as nombre from mon_dossier group by id
union all
select id, '/communication/documents', count(*)::int from suivi_documents group by id
union all
select id, '/communication/tickets', count(*)::int from suivi_tickets group by id
union all
select id, '/mes-echanges/tickets', count(*)::int from mes_tickets group by id;

revoke all on public.pastilles_menu from anon, authenticated;
