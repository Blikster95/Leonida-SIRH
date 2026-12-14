-- Notifications de démonstration (migrations 0004, 0005 et 0007) : leurs liens cibles visaient des pages
-- jamais créées (« /gta/plannings », « /recrutement/offres », « /administration/paie »…), ce qui menait à une
-- page 404 depuis l'onglet « Notification » de « Mes échanges », qui redirige désormais vers ce lien au clic.
-- Chaque lien est remplacé par la page existante la plus proche. Seuls ces chemins exacts sont visés :
-- aucune notification réellement émise par un module (liens valides) n'est touchée. Rejouable sans effet.

update public.alertes a
   set lien = c.nouveau
  from (values
    -- Administration du personnel : espace salarié « Mon dossier », section documents quand elle est visée.
    ('ADP', '/administration/documents', '/administration/mon-dossier#documents-administratifs'),
    ('ADP', '/administration/pieces', '/administration/mon-dossier#documents-administratifs'),
    ('ADP', '/administration/habilitations', '/administration/mon-dossier'),
    ('ADP', '/administration/coordonnees', '/administration/mon-dossier'),
    ('ADP', '/administration/paie', '/administration/mon-dossier'),
    -- GTA : une seule route, l'espace utilisateur (« /gta »).
    ('GTA', '/gta/badgeages', '/gta'),
    ('GTA', '/gta/plannings', '/gta'),
    ('GTA', '/gta/teletravail', '/gta'),
    ('GTA', '/gta/heures-supplementaires', '/gta'),
    ('GTA', '/gta/soldes', '/gta'),
    ('GTA', '/gta/absences', '/gta'),
    -- Recrutement : une seule route ; les offres ont leur onglet interne.
    ('RECRUTEMENT', '/recrutement/offres', '/recrutement?onglet=offres'),
    ('RECRUTEMENT', '/recrutement/candidatures', '/recrutement'),
    ('RECRUTEMENT', '/recrutement/entretiens', '/recrutement'),
    ('RECRUTEMENT', '/recrutement/integrations', '/recrutement')
  ) as c(module, ancien, nouveau)
 where a.module = c.module
   and a.lien = c.ancien;

-- « Contrat CDD arrivant à échéance » : la page Contrat existe mais est réservée au service RH (404 pour les autres).
-- Pour les destinataires hors RH (ni RH_ADMIN ni service RH), le lien renvoie vers leur propre « Mon dossier ».
update public.alertes a
   set lien = '/administration/mon-dossier'
  from public.collaborateurs c
 where c.id_collaborateur = a.id_destinataire
   and a.module = 'ADP'
   and a.lien = '/administration/contrats'
   and a.intitule = 'Contrat CDD arrivant à échéance dans quinze jours'
   and c.profil_acces is distinct from 'RH_ADMIN'
   and c.code_service is distinct from 'RH';
