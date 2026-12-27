-- Étape 18 : GTA, motif « Congé sabbatique » (sans décompte CP / RTT, 1 an d'ancienneté requis : voir eligibilite.ts).
-- Rejouable : la contrainte est reposée à chaque `npm run db:migrate` avec la liste complète des motifs.
alter table public.gta_demandes drop constraint if exists gta_demandes_type_demande_check;
alter table public.gta_demandes add constraint gta_demandes_type_demande_check check (type_demande in (
  'CP', 'RTT', 'CET', 'RECUPERATION', 'REPOS_COMPENSATEUR', 'RCE',
  'MARIAGE_SALARIE', 'MARIAGE_FAMILLE', 'DECES_FAMILLE', 'ENFANT_MALADE', 'PROCHE_AIDANT', 'ACCORD_HANDICAP',
  'CONTRAT_ECOLE', 'FORMATION_PAYEE', 'BILAN_COMPETENCES',
  'TELETRAVAIL', 'MALADIE', 'ABSENCE_REMUNEREE', 'ABSENCE_NON_REMUNEREE',
  'GARDE_NATIONALE_PAYEE', 'GARDE_NATIONALE_NON_PAYEE', 'FORMATION_POMPIER', 'CONGE_SABBATIQUE',
  'HEURES_SUP', 'PREAVIS'
));
