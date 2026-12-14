-- Module Recrutement – corrections de la recette du Lot 1 (07/12/2026) et évolution « prime de cooptation ».
-- Rejouable (`npm run db:migrate` relance tous les fichiers).

-- ---------------------------------------------------------------------------------------------------
-- C-35 à C-38 : « Non retenue » rejoint les autres statuts (une seule saisie). « Retenue » = recrutement
-- abouti (L1-G09). Statuts finaux, rangés en archive : Retenue, Non retenue, Recrutement clôturé.
-- La colonne `issue` n'est plus utilisée (conservée pour l'historique des données).
-- ---------------------------------------------------------------------------------------------------
alter table public.recrutement_cooptations drop constraint if exists recrutement_cooptations_issue_ck;
alter table public.recrutement_cooptations drop constraint if exists recrutement_cooptations_statut_check;

update public.recrutement_cooptations set statut = 'RETENUE', issue = null where statut = 'CLOTUREE' and issue = 'RECRUTE';
update public.recrutement_cooptations set statut = 'NON_RETENUE', issue = null where statut = 'CLOTUREE' and issue = 'NON_RETENU';

alter table public.recrutement_cooptations add constraint recrutement_cooptations_statut_check
  check (statut in ('RECUE', 'ETUDIEE', 'RETENUE', 'NON_RETENUE', 'CLOTUREE'));

-- C-18 : précision libre quand la relation est « Autre ».
alter table public.recrutement_cooptations add column if not exists relation_precision text
  check (relation_precision is null or char_length(relation_precision) <= 120);

-- Évolution prime : montant par personne (cooptant ET coopté) figé au dépôt, pour le suivi ; aucun paiement géré.
alter table public.recrutement_cooptations add column if not exists prime_montant numeric(10, 2)
  check (prime_montant is null or prime_montant >= 0);

-- ---------------------------------------------------------------------------------------------------
-- Offres : poste de manager (prime majorée) et manager du poste (C-35 : il suit les cooptations de son équipe).
-- ---------------------------------------------------------------------------------------------------
alter table public.recrutement_offres add column if not exists poste_manager boolean not null default false;
alter table public.recrutement_offres add column if not exists id_manager integer
  references public.collaborateurs (id_collaborateur) on delete set null;

-- Manager du poste par défaut : le manager du service qui encadre le plus de salariés.
update public.recrutement_offres o
   set id_manager = (
     select c.id_collaborateur from public.collaborateurs c
      where c.profil_acces = 'MANAGER' and c.code_service = o.code_service
      order by (select count(*) from public.collaborateurs s where s.id_manager = c.id_collaborateur) desc, c.id_collaborateur
      limit 1)
 where o.id_manager is null;

-- Offre de démonstration d'un poste de manager (prime de 1 500 €).
insert into public.recrutement_offres
  (reference, intitule, code_service, lieu, type_contrat, missions, competences, statut, ouverte_cooptation,
   cooptation_ouverte_le, prime_eligible, poste_manager, id_manager)
-- WHERE NOT EXISTS plutôt que ON CONFLICT : voir 0023 (contrainte CHECK de 0026 vérifiée avant le conflit).
select v.*
  from (values
  ('OFF-2026-010', 'Responsable d''équipe commerciale', 'VENTES', 'Lyon', 'CDI',
   'Encadrer une équipe de 8 commerciaux.
Fixer et suivre les objectifs de l''équipe.
Développer les comptes stratégiques de la région.',
   '{Management,Négociation,CRM,Stratégie}'::text[], 'PUBLIEE', true, now(), true, true, 1043)
  ) as v (reference, intitule, code_service, lieu, type_contrat, missions, competences, statut, ouverte_cooptation,
          cooptation_ouverte_le, prime_eligible, poste_manager, id_manager)
 where not exists (select 1 from public.recrutement_offres o where o.reference = v.reference);

-- ---------------------------------------------------------------------------------------------------
-- Paramètres issus de la recette.
-- ---------------------------------------------------------------------------------------------------
-- C-18 : liste attendue des relations. Ne remplace que la liste d'origine (une liste déjà adaptée est conservée).
update public.recrutement_parametres
   set valeur = '["Ancien collègue", "Connaissance", "Relation professionnelle", "Autre"]', updated_at = now()
 where cle = 'relations'
   and valeur = '["Ancien collègue", "Contact professionnel", "Ami ou amie", "Membre de la famille", "Camarade d''études", "Autre"]'::jsonb;

insert into public.recrutement_parametres (cle, valeur, description) values
  ('prime_montants', '{"Stage": 500, "Alternance": 500, "CDD": 500, "CDI": 1000, "MANAGER": 1500, "Freelance": null}',
   'Montant de la prime de cooptation, versé au cooptant ET au coopté, par type de contrat ; MANAGER s''applique aux postes de manager. null = pas de prime.'),
  ('prime_mention',
   '"La prime n''est versée qu''après la validation de la période d''essai de la personne recrutée. Tant que la période d''essai n''est pas validée, aucun montant n''est distribué."',
   'Point d''attention affiché avec le montant de la prime.')
on conflict (cle) do nothing;

update public.recrutement_parametres
   set valeur = '{"RECUE": "La recommandation est arrivée à l''équipe recrutement.", "ETUDIEE": "La recommandation a été transformée en candidature et est à l''étude.", "RETENUE": "La personne recommandée est recrutée.", "NON_RETENUE": "La personne recommandée n''est pas retenue pour ce poste.", "CLOTUREE": "Le recrutement sur ce poste est terminé, sans décision sur cette personne."}',
       description = 'Définition de chaque statut, affichée au profil recrutement et au manager du poste (À VALIDER n° 5). Le salarié à l''origine ne voit plus les statuts (recette C-35).',
       updated_at = now()
 where cle = 'statuts' and not (valeur ? 'NON_RETENUE');
