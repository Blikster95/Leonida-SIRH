-- Étape 66 : certificat de travail généré à la sortie d'un salarié et 7 jours avant le terme d'un CDD ou d'une alternance.
-- Uniquement additive et rejouable : 3 contrôles élargis, 1 colonne facultative et 1 type de document ; aucune donnée existante modifiée,
-- aucune nouvelle table. Suppose 0065_documents_contractuels.sql. À appliquer seule : node scripts/migrate.mjs 0066_certificats_travail.sql.
-- Sans elle, l'application fonctionne comme avant : aucun certificat n'est généré.

-- 1. Nouveau modèle Word (Paramétrage > Document).
alter table public.modeles_documents drop constraint if exists modeles_documents_type_chk;
alter table public.modeles_documents add constraint modeles_documents_type_chk
  check (type_document in ('contrat_cdi', 'contrat_cdd', 'avenant_temps_travail', 'certificat_travail'));

-- 2. Certificat généré : rien à faire signer par le salarié, il est aussitôt rangé dans adp_documents (« DEPOSE »). `date_sortie` est la date de fin
--    de contrat écrite dans le PDF : elle signale un certificat à refaire ou à retirer quand le contrat change ensuite.
--    Un seul par période de contrat : contrainte documents_generes_periode_uk (0065).
alter table public.documents_generes add column if not exists date_sortie date;
alter table public.documents_generes drop constraint if exists documents_generes_type_chk;
alter table public.documents_generes add constraint documents_generes_type_chk
  check (type_document in ('contrat_cdi', 'contrat_cdd', 'avenant_temps_travail', 'certificat_travail'));
alter table public.documents_generes drop constraint if exists documents_generes_statut_chk;
alter table public.documents_generes add constraint documents_generes_statut_chk check (statut in ('EN_ATTENTE', 'ENVOYE', 'SIGNE', 'DEPOSE'));
alter table public.documents_generes drop constraint if exists documents_generes_certificat_chk;
alter table public.documents_generes add constraint documents_generes_certificat_chk
  check ((type_document = 'certificat_travail') = (statut = 'DEPOSE') and (type_document = 'certificat_travail') = (date_sortie is not null));

-- 3. Type du document archivé. Inactif : il a un libellé, mais n'est pas proposé au dépôt ni aux demandes.
insert into public.param_adp_types_documents (code, libelle, obligatoire, actif, ordre) values
  ('CERTIFICAT_TRAVAIL', 'Certificat de travail', false, false, 92)
on conflict (code) do nothing;
