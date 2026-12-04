-- Étape 4 : les alertes deviennent des messages lisibles façon e-mail.
alter table public.alertes add column if not exists corps text not null default '';
-- Expéditeur humain ; null = « Notification auto » (générée par un module, sans réponse possible).
alter table public.alertes add column if not exists id_expediteur integer
  references public.collaborateurs (id_collaborateur) on delete set null;
-- Personnes en copie (Cc), par id_collaborateur.
alter table public.alertes add column if not exists ids_copie integer[] not null default '{}';

-- Remplacement des exemples de l'étape 3 par des textes plus variés.
delete from public.alertes
 where id_expediteur is null and intitule in (
   'Badgeage manquant hier',
   'Visite médicale à planifier pour un collaborateur',
   'Nouvelle candidature reçue',
   'Demande de congés en attente de validation manager',
   'Contrat CDD arrivant à échéance dans 15 jours');

-- Notifications automatiques fictives, une seule fois par compte.
insert into public.alertes (id_destinataire, module, niveau, intitule, corps, lien, genere_le, lu, deleted_at)
select a.id_collaborateur, e.module, e.niveau, e.intitule, e.corps, e.lien, now() - e.age, e.lu,
       case when e.corbeille then now() - interval '2 days' end
  from public.comptes_acces a
 cross join (values
   ('GTA', 'ROUGE', 'Badgeage manquant le mardi 1er décembre au matin',
    E'Aucun badgeage d''arrivée n''a été enregistré le mardi 1er décembre au matin.\n\nMerci de régulariser votre pointage ou de déposer une justification d''absence dans la GTA avant la clôture mensuelle.',
    '/gta/badgeages', interval '20 minutes', false, false),
   ('ADP', 'ORANGE', 'Renouvellement obligatoire de l''habilitation électrique',
    E'Votre habilitation électrique arrive à expiration dans 45 jours.\n\nLe renouvellement est obligatoire pour continuer à intervenir sur les installations. Une session de formation doit être planifiée avec le service RH.',
    '/administration/habilitations', interval '3 hours', false, false),
   ('RECRUTEMENT', 'VERT', 'Nouvelle candidature reçue pour l''offre Chargé.e de recrutement',
    E'Une nouvelle candidature a été déposée sur l''offre « Chargé.e de recrutement ».\n\nLe dossier est disponible dans le module Recrutement.',
    '/recrutement/candidatures', interval '1 day', false, false),
   ('GTA', 'ORANGE', 'Déménagement : réorganisation administrative des plannings',
    E'Suite au déménagement des locaux, les plannings de la semaine prochaine sont réorganisés.\n\nVérifiez vos nouveaux horaires et signalez toute incompatibilité à votre manager.',
    '/gta/plannings', interval '2 days', true, false),
   ('ADP', 'ROUGE', 'Contrat CDD arrivant à échéance dans quinze jours',
    E'Le contrat à durée déterminée arrive à échéance dans quinze jours.\n\nUne décision de renouvellement, de transformation en CDI ou de fin de contrat doit être prise rapidement.',
    '/administration/contrats', interval '4 days', false, true),
   ('RECRUTEMENT', 'ORANGE', 'Entretien téléphonique reprogrammé',
    E'L''entretien téléphonique initialement prévu jeudi est reprogrammé au lundi suivant à 10 h.\n\nLe candidat a confirmé sa disponibilité.',
    '/recrutement/entretiens', interval '5 days', true, true)
 ) as e (module, niveau, intitule, corps, lien, age, lu, corbeille)
 where not exists (
   select 1 from public.alertes x
    where x.id_destinataire = a.id_collaborateur and x.intitule = 'Badgeage manquant le mardi 1er décembre au matin');

-- Message humain fictif (le manager écrit à son équipe, collègues en copie) : réponse possible.
insert into public.alertes (id_destinataire, id_expediteur, ids_copie, module, niveau, intitule, corps, lien, genere_le)
select c.id_collaborateur, c.id_manager,
       array(select x.id_collaborateur from public.collaborateurs x
              where x.id_manager = c.id_manager and x.id_collaborateur <> c.id_collaborateur
              order by x.id_collaborateur limit 2),
       'ADP', 'VERT', 'Point d''équipe jeudi : ordre du jour à préparer',
       E'Bonjour,\n\nNotre point d''équipe aura lieu jeudi à 9 h 30. Merci de préparer vos sujets et de me les transmettre d''ici mercredi soir.\n\nBonne journée.',
       '/mes-echanges', now() - interval '6 hours'
  from public.comptes_acces a
  join public.collaborateurs c using (id_collaborateur)
 where c.id_manager is not null
   and not exists (
     select 1 from public.alertes x
      where x.id_destinataire = c.id_collaborateur and x.intitule = 'Point d''équipe jeudi : ordre du jour à préparer');
