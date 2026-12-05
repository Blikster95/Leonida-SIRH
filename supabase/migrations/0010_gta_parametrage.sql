-- Étape 10 : GTA, Lot 3 (Espace Paramétrage) : cycles de travail, majorations, jours fériés et ponts.
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations (aucune donnée saisie n'est écrasée).

create table if not exists public.gta_cycles_travail (
  id                serial primary key,
  -- Identifiant stable (« 35H », « FORFAIT_JOURS »…), non modifiable depuis l'interface.
  code              text unique not null check (code ~ '^[A-Z0-9_]{2,30}$'),
  libelle           text not null check (char_length(btrim(libelle)) between 2 and 80),
  -- 0 pour un forfait jours : la durée n'est pas décomptée en heures.
  heures_hebdo      numeric(4,2) not null check (heures_hebdo between 0 and 48),
  rtt_annuels       numeric(4,1) not null default 0 check (rtt_annuels between 0 and 60),
  est_forfait_jours boolean not null default false,
  actif             boolean not null default true,
  constraint gta_cycles_heures_chk check (est_forfait_jours or heures_hebdo > 0)
);

insert into public.gta_cycles_travail (code, libelle, heures_hebdo, rtt_annuels, est_forfait_jours) values
  ('35H',           'Temps plein 35h',   35.00,  0.0, false),
  ('39H',           'Temps plein 39h',   39.00, 10.0, false),
  ('FORFAIT_JOURS', 'Forfait 218 jours',  0.00, 12.0, true)
on conflict (code) do nothing;

create table if not exists public.gta_regles_majoration (
  id              serial primary key,
  tranche         text not null check (char_length(btrim(tranche)) between 2 and 80),
  taux_majoration numeric(5,2) not null check (taux_majoration between 0 and 300),
  compensation    text not null default 'RECUPERATION' check (compensation in ('RECUPERATION', 'PAIEMENT'))
);

-- Tranches par défaut posées une seule fois : une tranche supprimée depuis l'interface ne revient pas.
insert into public.gta_regles_majoration (tranche, taux_majoration, compensation)
select t.tranche, t.taux, 'RECUPERATION'
  from (values ('De la 36e à la 43e heure', 25.00), ('À partir de la 44e heure', 50.00)) as t (tranche, taux)
 where not exists (select 1 from public.gta_regles_majoration);

create table if not exists public.gta_jours_feries (
  id                 serial primary key,
  date_ferie         date unique not null,
  libelle            text not null check (char_length(btrim(libelle)) between 2 and 80),
  -- true : jour de fermeture ou pont décidé par l'employeur (supprimable) ; false : jour férié.
  est_fictif_ou_pont boolean not null default false
);

insert into public.gta_jours_feries (date_ferie, libelle) values
  ('2026-01-01', 'Jour de l''an'),
  ('2026-04-06', 'Lundi de Pâques'),
  ('2026-05-01', 'Fête du Travail'),
  ('2026-05-08', 'Victoire 1945'),
  ('2026-05-14', 'Ascension'),
  ('2026-05-25', 'Lundi de Pentecôte'),
  ('2026-07-14', 'Fête nationale'),
  ('2026-08-15', 'Assomption'),
  ('2026-11-01', 'Toussaint'),
  ('2026-11-11', 'Armistice 1918'),
  ('2026-12-25', 'Noël'),
  ('2027-01-01', 'Jour de l''an'),
  ('2027-03-29', 'Lundi de Pâques'),
  ('2027-05-01', 'Fête du Travail'),
  ('2027-05-08', 'Victoire 1945'),
  ('2027-05-06', 'Ascension'),
  ('2027-05-17', 'Lundi de Pentecôte'),
  ('2027-07-14', 'Fête nationale'),
  ('2027-08-15', 'Assomption'),
  ('2027-11-01', 'Toussaint'),
  ('2027-11-11', 'Armistice 1918'),
  ('2027-12-25', 'Noël')
on conflict (date_ferie) do nothing;

-- Même politique que les autres tables : aucun accès avec la clé publique, lecture côté serveur uniquement.
alter table public.gta_cycles_travail enable row level security;
revoke all on public.gta_cycles_travail from anon, authenticated;
alter table public.gta_regles_majoration enable row level security;
revoke all on public.gta_regles_majoration from anon, authenticated;
alter table public.gta_jours_feries enable row level security;
revoke all on public.gta_jours_feries from anon, authenticated;
