-- Étape 21 : ADP, « Dossier personnel » (service RH et RH_ADMIN) : dossier unique par salarié, personnes à charge,
-- rétention de 3 ans après la sortie et libération du matricule.
-- Nom, prénom, date de naissance et mail pro restent dans la table centrale public.collaborateurs (aucune copie).
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations.

create table if not exists public.adp_dossiers_personnels (
  id_collaborateur      integer primary key references public.collaborateurs (id_collaborateur) on delete cascade,
  civilite              text check (civilite in ('M', 'MME')),
  nom_jeune_fille       text check (char_length(nom_jeune_fille) between 1 and 80),
  situation_familiale   text check (situation_familiale in ('CELIBATAIRE', 'MARIE', 'PACSE', 'DIVORCE', 'VEUF')),
  numero_secu           text check (numero_secu ~ '^[0-9]{15}$'),
  departement_naissance text check (char_length(departement_naissance) between 1 and 60),
  ville_naissance       text check (char_length(ville_naissance) between 1 and 80),
  pays_naissance        text check (char_length(pays_naissance) between 1 and 60),
  adresse_1             text check (char_length(adresse_1) between 1 and 120),
  adresse_2             text check (char_length(adresse_2) between 1 and 120),
  code_postal           text check (code_postal ~ '^[0-9A-Za-z -]{3,10}$'),
  ville                 text check (char_length(ville) between 1 and 80),
  telephone_perso       text check (telephone_perso ~ '^\+?[0-9 .()-]{6,20}$'),
  email_perso           text check (char_length(email_perso) <= 120 and email_perso ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  urgence_nom           text check (char_length(urgence_nom) between 1 and 120),
  urgence_lien          text check (char_length(urgence_lien) between 1 and 60),
  urgence_telephone     text check (urgence_telephone ~ '^\+?[0-9 .()-]{6,20}$'),
  methode_remuneration  text check (methode_remuneration in ('ESPECE', 'CHEQUE', 'RIB')),
  iban                  text check (iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  bic                   text check (bic ~ '^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$'),
  nom_banque            text check (char_length(nom_banque) between 1 and 80),
  id_auteur             integer references public.collaborateurs (id_collaborateur) on delete set null,
  modifie_le            timestamptz not null default now(),
  -- Coordonnées bancaires conservées uniquement pour un paiement par virement (RIB).
  constraint adp_dossiers_banque_rib_chk check (methode_remuneration = 'RIB' or (iban is null and bic is null and nom_banque is null))
);

-- Enfants / personnes à charge (spécification : employee_dependents).
create table if not exists public.adp_personnes_a_charge (
  id               bigint generated always as identity primary key,
  id_collaborateur integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  nom              text not null check (char_length(nom) between 1 and 80),
  prenom           text not null check (char_length(prenom) between 1 and 80),
  date_naissance   date not null check (date_naissance >= date '1900-01-01')
);
create index if not exists adp_personnes_a_charge_collaborateur_idx on public.adp_personnes_a_charge (id_collaborateur, date_naissance);

alter table public.adp_dossiers_personnels enable row level security;
revoke all on public.adp_dossiers_personnels from anon, authenticated;
alter table public.adp_personnes_a_charge enable row level security;
revoke all on public.adp_personnes_a_charge from anon, authenticated;

-- Rétention : un salarié sorti (date_fin_contrat passée) est conservé 3 ans après sa sortie. Passé ce délai, il est
-- supprimé de la table centrale avec toutes ses données (dossier, personnes à charge, contrats, alertes, messagerie,
-- GTA), ce qui libère son matricule. Renvoie le nombre de salariés purgés.
create or replace function public.adp_purger_dossiers_expires() returns integer
language plpgsql as $$
declare
  ids integer[];
begin
  select coalesce(array_agg(id_collaborateur), '{}') into ids
    from public.collaborateurs
   where date_fin_contrat is not null
     and date_fin_contrat + interval '3 years' < (now() at time zone 'Europe/Paris')::date;
  if cardinality(ids) = 0 then
    return 0;
  end if;
  -- Références sans suppression en cascade : rattachements hiérarchiques et historique GTA.
  update public.collaborateurs set id_manager = null where id_manager = any (ids) and not (id_collaborateur = any (ids));
  delete from public.gta_regularisations where id_collaborateur = any (ids);
  delete from public.gta_demandes where id_collaborateur = any (ids);
  delete from public.collaborateurs where id_collaborateur = any (ids);
  return cardinality(ids);
end $$;

-- Attribution des matricules : après la purge, plus petit matricule libre à partir de 1001
-- (un matricule libéré par la purge est donc réattribué au prochain salarié entrant).
create or replace function public.adp_prochain_matricule() returns integer
language plpgsql as $$
declare
  libre integer;
begin
  perform public.adp_purger_dossiers_expires();
  select min(s) into libre
    from generate_series(1001, coalesce((select max(id_collaborateur) from public.collaborateurs), 1000) + 1) s
   where not exists (select 1 from public.collaborateurs c where c.id_collaborateur = s);
  return libre;
end $$;

revoke all on function public.adp_purger_dossiers_expires() from public, anon, authenticated;
revoke all on function public.adp_prochain_matricule() from public, anon, authenticated;
