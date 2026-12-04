-- Étape 5 : exemples fictifs supplémentaires (8 notifications par compte) pour tester la pagination à 10 messages.
insert into public.alertes (id_destinataire, module, niveau, intitule, corps, lien, genere_le, lu)
select a.id_collaborateur, e.module, e.niveau, e.intitule, e.corps, e.lien, now() - e.age, e.lu
  from public.comptes_acces a
 cross join (values
   ('GTA', 'VERT', 'Demande de télétravail validée pour la semaine prochaine',
    E'Votre demande de télétravail pour la semaine prochaine a été validée par votre manager.',
    '/gta/teletravail', interval '6 days', false),
   ('ADP', 'ORANGE', 'Mise à jour de vos coordonnées bancaires à confirmer',
    E'Une modification de vos coordonnées bancaires a été enregistrée.\n\nMerci de confirmer ce changement auprès du service RH avant la prochaine paie.',
    '/administration/coordonnees', interval '7 days', true),
   ('RECRUTEMENT', 'VERT', 'Offre « Développeur.se full stack » publiée',
    E'L''offre « Développeur.se full stack » est désormais publiée sur le site carrières.',
    '/recrutement/offres', interval '8 days', true),
   ('GTA', 'ROUGE', 'Dépassement du plafond hebdomadaire d''heures supplémentaires',
    E'Le plafond hebdomadaire d''heures supplémentaires a été dépassé cette semaine.\n\nUne régularisation ou une validation exceptionnelle est nécessaire.',
    '/gta/heures-supplementaires', interval '9 days', false),
   ('ADP', 'VERT', 'Attestation employeur disponible',
    E'Votre attestation employeur est disponible au téléchargement dans votre dossier.',
    '/administration/documents', interval '10 days', true),
   ('RECRUTEMENT', 'ORANGE', 'Période d''essai : entretien de mi-parcours à planifier',
    E'L''entretien de mi-parcours de la période d''essai doit être planifié dans les deux prochaines semaines.',
    '/recrutement/integrations', interval '11 days', false),
   ('GTA', 'VERT', 'Solde de congés payés mis à jour',
    E'Votre solde de congés payés a été mis à jour suite à la clôture mensuelle.',
    '/gta/soldes', interval '12 days', true),
   ('ADP', 'ROUGE', 'Pièce justificative manquante dans le dossier administratif',
    E'Une pièce justificative obligatoire est manquante dans votre dossier administratif.\n\nMerci de la transmettre au service RH dans les meilleurs délais.',
    '/administration/pieces', interval '13 days', false)
 ) as e (module, niveau, intitule, corps, lien, age, lu)
 where not exists (
   select 1 from public.alertes x
    where x.id_destinataire = a.id_collaborateur and x.intitule = 'Demande de télétravail validée pour la semaine prochaine');
