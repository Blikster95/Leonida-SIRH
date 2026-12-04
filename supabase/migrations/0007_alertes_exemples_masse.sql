-- Étape 7 : exemples en masse pour tester la pagination par numéros (fenêtres de 3 pages et « ... »).
-- Réservé aux 3 comptes de démonstration (RH_ADMIN 1012, MANAGER 1043, COLLABORATEUR 1044, cf. src/core/auth/connexion.ts) :
-- 100 notifications chacun (dont 10 en corbeille) et un message de collègue placé en corbeille.
insert into public.alertes (id_destinataire, module, niveau, intitule, corps, lien, genere_le, lu, deleted_at)
select d.id, m.module, m.niveau,
       m.intitule || ' (n° ' || g.n || ')',
       m.corps || E'\n\nMessage d''exemple n° ' || g.n || ', généré pour tester la pagination.',
       m.lien,
       now() - interval '14 days' - g.n * interval '7 hours',
       g.n % 3 <> 0,
       case when g.n % 10 = 0 then now() - interval '1 day' - g.n * interval '5 minutes' end
  from (values (1012), (1043), (1044)) as d (id)
  join public.comptes_acces a on a.id_collaborateur = d.id
 cross join generate_series(1, 100) as g (n)
  join (values
   (0, 'GTA', 'VERT', 'Pointage validé pour la journée', 'Votre pointage de la journée a été validé automatiquement.', '/gta/badgeages'),
   (1, 'ADP', 'ORANGE', 'Document RH à signer électroniquement', 'Un document RH est en attente de votre signature électronique.', '/administration/documents'),
   (2, 'RECRUTEMENT', 'VERT', 'Candidature transmise au manager', 'Une candidature a été transmise au manager pour avis.', '/recrutement/candidatures'),
   (3, 'GTA', 'ROUGE', 'Absence non justifiée à régulariser', 'Une absence non justifiée doit être régularisée dans la GTA.', '/gta/absences'),
   (4, 'ADP', 'VERT', 'Bulletin de paie disponible', 'Votre bulletin de paie est disponible dans votre espace.', '/administration/paie'),
   (5, 'RECRUTEMENT', 'ORANGE', 'Entretien à confirmer avec le candidat', 'Un entretien est en attente de confirmation par le candidat.', '/recrutement/entretiens'),
   (6, 'GTA', 'ORANGE', 'Planning de la semaine modifié', 'Votre planning de la semaine a été modifié par votre manager.', '/gta/plannings')
  ) as m (k, module, niveau, intitule, corps, lien) on m.k = g.n % 7
 where not exists (
   select 1 from public.alertes x where x.id_destinataire = d.id and x.intitule like '% (n° 1)');

-- Message de collègue en corbeille : consultable, mais réponse impossible.
insert into public.alertes (id_destinataire, id_expediteur, module, niveau, intitule, corps, lien, genere_le, deleted_at)
select d.id,
       (select x.id_collaborateur from public.collaborateurs x
         where x.id_collaborateur <> d.id
           and (x.date_fin_contrat is null or x.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)
         order by (x.code_service = c.code_service) desc, x.id_collaborateur
         limit 1),
       'ADP', 'VERT', 'Covoiturage pour le séminaire de janvier',
       E'Bonjour,\n\nJe propose un covoiturage pour le séminaire de janvier, départ 8 h devant le siège. Il reste deux places.\n\nÀ bientôt.',
       '/mes-echanges', now() - interval '3 days', now() - interval '1 day'
  from (values (1012), (1043), (1044)) as d (id)
  join public.collaborateurs c on c.id_collaborateur = d.id
 where not exists (
   select 1 from public.alertes x where x.id_destinataire = d.id and x.intitule = 'Covoiturage pour le séminaire de janvier');
