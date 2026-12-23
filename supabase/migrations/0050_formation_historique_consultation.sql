-- Module Formation – traçabilité RGPD (recette CF-60, BS-48, RC-49) : les consultations des données personnelles
-- d'un autre salarié (formations, besoins, notes de compétences) sont tracées dans formation_historique, objet
-- « CONSULTATION » (id_objet = salarié consulté). Migration idempotente.

-- Même liste que la migration 0051, pour que rejouer ce fichier reste possible (nouvel objet : compléter 0049, 0050 et 0051).
alter table public.formation_historique drop constraint if exists formation_historique_objet_check;
alter table public.formation_historique add constraint formation_historique_objet_check check (objet in (
  'FORMATION', 'SESSION', 'PROPOSITION', 'LISTE', 'INSCRIPTION', 'EXPORT', 'BESOIN', 'REALISATION', 'BUDGET', 'NOTE', 'COMPETENCE', 'FAMILLE',
  'CONSULTATION', 'PARAMETRE', 'ATTENDU'));

-- Recherche du journal et de la fenêtre anti-doublon (même auteur, même salarié, 30 minutes).
create index if not exists formation_historique_consultation_idx
  on public.formation_historique (id_auteur, id_objet, cree_le desc) where objet = 'CONSULTATION';
