-- Étape 6 : un message fictif envoyé par un collègue (même service, encore présent), un autre collègue en copie.
-- Permet de tester « Répondre » / « Répondre à tous » et l'auto-complétion À / Cc / Cci.
with candidats as (
  select c.id_collaborateur as dest,
         array(select x.id_collaborateur
                 from public.collaborateurs x
                where x.code_service = c.code_service
                  and x.id_collaborateur <> c.id_collaborateur
                  and x.id_collaborateur is distinct from c.id_manager
                  and (x.date_fin_contrat is null or x.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)
                order by x.id_collaborateur
                limit 2) as collegues
    from public.comptes_acces a
    join public.collaborateurs c using (id_collaborateur)
)
insert into public.alertes (id_destinataire, id_expediteur, ids_copie, module, niveau, intitule, corps, lien, genere_le)
select k.dest, k.collegues[1], k.collegues[2:2],
       'ADP', 'VERT', 'Relecture du dossier avant la réunion de vendredi',
       E'Salut,\n\nPeux-tu relire le dossier partagé avant la réunion de vendredi ? J''ai mis tes remarques de la dernière fois en commentaire.\n\nMerci d''avance !',
       '/mes-echanges', now() - interval '90 minutes'
  from candidats k
 where cardinality(k.collegues) >= 1
   and not exists (
     select 1 from public.alertes x
      where x.id_destinataire = k.dest and x.intitule = 'Relecture du dossier avant la réunion de vendredi');
