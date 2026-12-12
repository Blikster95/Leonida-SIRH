-- GTA : nettoyage des données de démonstration (compte COLLABORATEUR de démo, Pierre Blanc, matricule 1044).
-- Son cycle de travail (forfait jours) est conservé : seules les données incohérentes ou de test sont corrigées.
-- Rejouable : chaque instruction ne vise que des lignes encore dans leur état d'origine.

-- 1. Demande d'heures supplémentaires du 8 décembre 2026 : incompatible avec le forfait jours
--    (un salarié en forfait jours n'est pas soumis au régime des heures supplémentaires).
--    Les lignes liées (justificatif, suivi ADP) suivent par « on delete cascade ».
delete from public.gta_demandes
 where id_collaborateur = 1044
   and type_demande = 'HEURES_SUP'
   and date_debut = date '2026-12-08'
   and date_fin = date '2026-12-08';

-- 2. Commentaire de test brut sur sa demande de CP du 21 au 25 décembre 2026 : vidé.
update public.gta_demandes
   set commentaire = null
 where id_collaborateur = 1044
   and type_demande = 'CP'
   and date_debut = date '2026-12-21'
   and date_fin = date '2026-12-25'
   and commentaire = 'test : poser des jours alors que le 25 est un jour férié';
