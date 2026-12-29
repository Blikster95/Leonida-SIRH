-- Étape 65 (bis) : contrats de travail et avenants générés en PDF d'après des modèles Word, suivi de leur signature, expiration des documents.
-- Numéro réservé à cette étape ; indépendante de 0065_audit_recapitulatif_mensuel.sql, qui porte le même numéro (l'ordre entre les deux est sans effet).
-- Uniquement additive et rejouable : 2 tables, 1 colonne facultative et 2 types de documents ; aucune donnée existante modifiée, aucune
-- nouvelle action d'audit (chaque ligne porte déjà son auteur et ses dates ; un modèle remplacé est inscrit à l'historique du Paramétrage).
-- À appliquer seule : node scripts/migrate.mjs 0065_documents_contractuels.sql. Sans elle, l'application fonctionne comme avant.

-- 1. Modèles Word importés dans Paramétrage > Document. Le plus récent de chaque type est le modèle actif ; sans ligne, l'application
--    utilise son modèle d'origine. Les anciens modèles restent en base : on sait ainsi lequel a servi à un document déjà généré.
create table if not exists public.modeles_documents (
  id             bigint generated always as identity primary key,
  type_document  text not null constraint modeles_documents_type_chk check (type_document in ('contrat_cdi', 'contrat_cdd', 'avenant_temps_travail')),
  nom_fichier    text not null constraint modeles_documents_nom_chk check (char_length(nom_fichier) between 1 and 200),
  contenu        bytea not null constraint modeles_documents_taille_chk check (octet_length(contenu) between 1 and 3145728),
  auteur         integer references public.collaborateurs (id_collaborateur) on delete set null,
  mis_a_jour_le  timestamptz not null default now()
);
create index if not exists modeles_documents_type_idx on public.modeles_documents (type_document, id desc);
create index if not exists modeles_documents_auteur_idx on public.modeles_documents (auteur);

-- 2. Documents générés et suivi de leur signature. Un seul par période de contrat et par type : le générer de nouveau remplace un document
--    non signé. Une fois signé, une copie est rangée dans adp_documents (Mon dossier > Mes documents) et la ligne ne change plus.
create table if not exists public.documents_generes (
  id                bigint generated always as identity primary key,
  id_collaborateur  integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  type_document     text not null constraint documents_generes_type_chk check (type_document in ('contrat_cdi', 'contrat_cdd', 'avenant_temps_travail')),
  -- Période de contrat ouverte par l'embauche ou par l'avenant ; vide si elle a été supprimée depuis.
  id_periode        bigint references public.adp_periodes_contrat (id) on delete set null,
  -- Vide : modèle d'origine de l'application.
  id_modele         bigint references public.modeles_documents (id) on delete set null,
  nom_fichier       text not null constraint documents_generes_nom_chk check (char_length(nom_fichier) between 1 and 200),
  pdf               bytea not null constraint documents_generes_taille_chk check (octet_length(pdf) between 1 and 10485760),
  -- EN_ATTENTE (« En attente »), ENVOYE (« Envoyé pour signature »), SIGNE (« Reçu / Signé »).
  statut            text not null default 'EN_ATTENTE' constraint documents_generes_statut_chk check (statut in ('EN_ATTENTE', 'ENVOYE', 'SIGNE')),
  genere_le         timestamptz not null default now(),
  -- Prénom et nom conservés : ce sont ceux du signataire écrits dans le document.
  genere_par        integer references public.collaborateurs (id_collaborateur) on delete set null,
  genere_par_nom    text not null,
  envoye_le         timestamptz,
  date_signature    date,
  recu_par          integer references public.collaborateurs (id_collaborateur) on delete set null,
  recu_le           timestamptz,
  id_document       bigint references public.adp_documents (id) on delete set null,
  constraint documents_generes_periode_uk unique (id_periode, type_document),
  constraint documents_generes_signature_chk check ((statut = 'SIGNE') = (date_signature is not null) and (statut = 'SIGNE') = (recu_le is not null)),
  constraint documents_generes_envoi_chk check (statut <> 'ENVOYE' or envoye_le is not null)
);
create index if not exists documents_generes_salarie_idx on public.documents_generes (id_collaborateur, genere_le desc);
create index if not exists documents_generes_modele_idx on public.documents_generes (id_modele);
create index if not exists documents_generes_genere_par_idx on public.documents_generes (genere_par);
create index if not exists documents_generes_recu_par_idx on public.documents_generes (recu_par);
create index if not exists documents_generes_document_idx on public.documents_generes (id_document);

-- 3. Date d'expiration d'un document administratif (pièce d'identité, titre de séjour…), renseignée par le service RH. Facultative.
alter table public.adp_documents add column if not exists date_expiration date;

-- 4. Types des documents signés archivés. Inactifs : ils ont un libellé, mais ne sont pas proposés au dépôt ni aux demandes.
insert into public.param_adp_types_documents (code, libelle, obligatoire, actif, ordre) values
  ('CONTRAT_TRAVAIL', 'Contrat de travail', false, false, 90),
  ('AVENANT_CONTRAT', 'Avenant au contrat de travail', false, false, 91)
on conflict (code) do nothing;

alter table public.modeles_documents enable row level security;
revoke all on public.modeles_documents from anon, authenticated;
alter table public.documents_generes enable row level security;
revoke all on public.documents_generes from anon, authenticated;
