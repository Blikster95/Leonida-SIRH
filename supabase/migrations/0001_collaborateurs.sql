-- Étape 1 : table des collaborateurs (19 colonnes du fichier BDD.xlsx).
create table if not exists public.collaborateurs (
  id_collaborateur      integer primary key,
  nom                   text not null,
  prenom                text not null,
  email                 text not null unique,
  date_naissance        date not null,
  date_embauche         date not null,
  type_contrat          text not null check (type_contrat in ('CDI','CDD','Alternance','Stage','Freelance')),
  code_service          text not null,
  intitule_poste        text not null,
  niveau_classification text not null,
  salaire_brut_mensuel  numeric(10,2) not null check (salaire_brut_mensuel >= 0),
  taux_temps_travail    numeric(3,2) not null check (taux_temps_travail > 0 and taux_temps_travail <= 1),
  solde_cp              numeric(5,2) not null,
  solde_rtt             numeric(5,2) not null,
  -- Différée : un salarié peut être importé avant son manager.
  id_manager            integer references public.collaborateurs (id_collaborateur) deferrable initially deferred,
  profil_acces          text not null check (profil_acces in ('RH_ADMIN','MANAGER','COLLABORATEUR')),
  niveau_formation      text,
  competences_cles      text[] not null default '{}',
  date_fin_contrat      date,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists collaborateurs_code_service_idx on public.collaborateurs (code_service);
create index if not exists collaborateurs_type_contrat_idx on public.collaborateurs (type_contrat);
create index if not exists collaborateurs_id_manager_idx on public.collaborateurs (id_manager);

-- Données sensibles (salaires, naissances) : aucun accès avec la clé publique.
-- L'application lit côté serveur ; les policies par rôle viendront avec l'authentification.
alter table public.collaborateurs enable row level security;
revoke all on public.collaborateurs from anon, authenticated;
