-- Étape 64 : retrait du module Paie simulé et de la DSN d'essai (hors périmètre, paie externalisée).
-- IRRÉVERSIBLE : supprime les réglages, périodes, variables, bulletins et exports DSN de la simulation (migration 0054).
-- À appliquer APRÈS le déploiement du code qui retire le module : l'export RGPD de l'ancienne version lit encore ces tables.
-- Rejouable : `npm run db:migrate` recrée ces tables vides (0054), puis les supprime ici.
--
-- Les actions d'audit PAYROLL_* restent dans la contrainte de security_audit_logs : le journal est en ajout seul et garde ses lignes.

-- Des tables enfants vers les tables parentes, sans « cascade » : une dépendance imprévue doit bloquer la migration.
drop table if exists public.paie_dsn_exports;
drop table if exists public.paie_bulletins;
drop table if exists public.paie_variables;
drop table if exists public.paie_periodes;
drop table if exists public.paie_parametres;

-- Notifications de démonstration de la migration 0007 seulement (intitulé, texte et comptes de démonstration), jamais un message réel.
delete from public.alertes
 where module = 'ADP'
   and id_expediteur is null
   and id_destinataire in (1012, 1043, 1044)
   and intitule like 'Bulletin de paie disponible (n° %)'
   and corps like 'Votre bulletin de paie est disponible dans votre espace.%Message d''exemple n° %';
