-- Module E, Paie, Lot 1 : réglages, périodes et variables mensuelles ; tables des Lots 2 (bulletins) et 4 (DSN).
--
-- SIMULATION PÉDAGOGIQUE : cotisations forfaitaires, non conformes à la législation.
-- Les salariés, leur contrat et leur salaire sont toujours lus dans public.collaborateurs et public.adp_periodes_contrat.
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations. Les tables existantes et les réglages modifiés depuis
-- l'interface ne sont jamais écrasés ; aucune contrainte n'est reposée.

/* ---------- Réglages (ligne unique) ---------- */

create table if not exists public.paie_parametres (
  id                            integer primary key default 1 check (id = 1),
  code_idcc                     text not null default '1513' check (code_idcc ~ '^[0-9]{1,4}$'),
  libelle_idcc                  text not null default 'IDCC 1513 — Production des eaux embouteillées, boissons rafraîchissantes et bières',
  -- Taux en % du brut.
  taux_cotisations_salariales   numeric(5,2) not null default 22.00 check (taux_cotisations_salariales between 0 and 100),
  taux_cotisations_patronales   numeric(5,2) not null default 42.00 check (taux_cotisations_patronales between 0 and 100),
  -- Montants en euros (par titre pour le ticket restaurant, par mois sinon).
  tr_valeur_faciale             numeric(8,2) not null default 9.00 check (tr_valeur_faciale >= 0),
  tr_part_employeur_pct         numeric(5,2) not null default 50.00 check (tr_part_employeur_pct between 0 and 100),
  indemnite_transport_mensuelle numeric(8,2) not null default 40.00 check (indemnite_transport_mensuelle >= 0),
  mutuelle_standard             numeric(8,2) not null default 35.00 check (mutuelle_standard >= 0),
  mutuelle_option_1             numeric(8,2) not null default 15.00 check (mutuelle_option_1 >= 0),
  mutuelle_option_2             numeric(8,2) not null default 28.00 check (mutuelle_option_2 >= 0),
  mutuelle_famille_sup          numeric(8,2) not null default 25.00 check (mutuelle_famille_sup >= 0),
  prevoyance_standard           numeric(8,2) not null default 12.00 check (prevoyance_standard >= 0),
  prevoyance_avance             numeric(8,2) not null default 22.00 check (prevoyance_avance >= 0),
  -- Jours ouvrés moyens par mois, diviseur de la retenue pour absence.
  base_jours_absence            numeric(5,2) not null default 21.67 check (base_jours_absence > 0 and base_jours_absence <= 31),
  -- Prime d'ancienneté : [{"annees": 3, "taux": 3}, …], années révolues et % du brut.
  paliers_anciennete_json       jsonb not null default
    '[{"annees": 3, "taux": 3}, {"annees": 6, "taux": 6}, {"annees": 9, "taux": 9}, {"annees": 12, "taux": 12}, {"annees": 15, "taux": 15}]'
    check (jsonb_typeof(paliers_anciennete_json) = 'array'),
  dsn_code_urssaf               text not null default '827',
  dsn_ctp_deplafonne            text not null default '100',
  dsn_ctp_plafonne              text not null default '100',
  dsn_contact_nom               text,
  dsn_contact_email             text,
  dsn_contact_telephone         text,
  dsn_jour_echeance             integer not null default 15 check (dsn_jour_echeance between 1 and 31),
  updated_at                    timestamptz not null default now()
);
insert into public.paie_parametres (id) values (1) on conflict (id) do nothing;

/* ---------- Périodes et variables mensuelles ---------- */

create table if not exists public.paie_periodes (
  id                       integer generated always as identity primary key,
  annee                    integer not null check (annee between 2000 and 2100),
  mois                     integer not null check (mois between 1 and 12),
  statut                   text not null default 'EN_COURS' check (statut in ('EN_COURS', 'VALIDEE')),
  date_ouverture           timestamptz not null default now(),
  date_validation          timestamptz,
  id_valideur              integer references public.collaborateurs (id_collaborateur) on delete set null,
  -- Copie des réglages appliqués, figée à la validation de la période.
  parametres_snapshot_json jsonb,
  constraint paie_periodes_unique unique (annee, mois)
);

create table if not exists public.paie_variables (
  id                         integer generated always as identity primary key,
  id_periode                 integer not null references public.paie_periodes (id) on delete cascade,
  id_collaborateur           integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  heures_sup_nb              numeric(6,2) not null default 0 check (heures_sup_nb between 0 and 200),
  heures_sup_taux            numeric(5,2) not null default 25 check (heures_sup_taux between 0 and 300),
  prime_ponctuelle_montant   numeric(10,2) not null default 0 check (prime_ponctuelle_montant >= 0),
  prime_ponctuelle_libelle   text check (char_length(prime_ponctuelle_libelle) <= 120),
  jours_absence_non_remuneree numeric(5,2) not null default 0 check (jours_absence_non_remuneree between 0 and 31),
  -- Heures sup et absences reprises de la GTA, non modifiées depuis à la main.
  source_gta                 boolean not null default false,
  updated_at                 timestamptz not null default now(),
  constraint paie_variables_unique unique (id_periode, id_collaborateur)
);
create index if not exists paie_variables_collaborateur_idx on public.paie_variables (id_collaborateur);

/* ---------- Bulletins (écrans du Lot 2) ---------- */

create table if not exists public.paie_bulletins (
  id                     integer generated always as identity primary key,
  id_periode             integer not null references public.paie_periodes (id),
  id_collaborateur       integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  salaire_base           numeric(10,2) not null default 0,
  prime_anciennete       numeric(10,2) not null default 0,
  indemnite_transport    numeric(10,2) not null default 0,
  montant_heures_sup     numeric(10,2) not null default 0,
  prime_ponctuelle       numeric(10,2) not null default 0,
  retenue_absences       numeric(10,2) not null default 0,
  brut_total             numeric(10,2) not null default 0,
  cotisations_salariales numeric(10,2) not null default 0,
  cotisations_patronales numeric(10,2) not null default 0,
  mutuelle_salariale     numeric(10,2) not null default 0,
  prevoyance_salariale   numeric(10,2) not null default 0,
  tr_part_salariale      numeric(10,2) not null default 0,
  tr_part_employeur      numeric(10,2) not null default 0,
  net_a_payer            numeric(10,2) not null default 0,
  cout_employeur         numeric(10,2) not null default 0,
  -- Détail du calcul, dont les bases DSN 02, 03 et 31.
  detail_json            jsonb not null default '{}',
  created_at             timestamptz not null default now(),
  constraint paie_bulletins_unique unique (id_periode, id_collaborateur)
);
create index if not exists paie_bulletins_collaborateur_idx on public.paie_bulletins (id_collaborateur);

/* ---------- Exports DSN (écrans du Lot 4) ---------- */

create table if not exists public.paie_dsn_exports (
  id                integer generated always as identity primary key,
  id_periode        integer not null references public.paie_periodes (id),
  type_declaration  text not null default 'NORMALE' check (type_declaration in ('NORMALE', 'ANNULE_REMPLACE')),
  -- Simulation : jamais d'envoi réel.
  mode_envoi        text not null default 'ESSAI' check (mode_envoi = 'ESSAI'),
  nom_fichier       text not null,
  nb_individus      integer not null default 0 check (nb_individus >= 0),
  nb_rubriques      integer not null default 0 check (nb_rubriques >= 0),
  total_brut        numeric(12,2) not null default 0,
  total_cotisations numeric(12,2) not null default 0,
  controles_json    jsonb not null default '[]',
  statut            text not null check (statut in ('GENERE', 'ERREUR')),
  id_auteur         integer references public.collaborateurs (id_collaborateur) on delete set null,
  created_at        timestamptz not null default now()
);
create index if not exists paie_dsn_exports_periode_idx on public.paie_dsn_exports (id_periode, created_at desc);

/* ---------- Accès : serveur de l'application uniquement ---------- */

do $$
declare t text;
begin
  foreach t in array array['paie_parametres', 'paie_periodes', 'paie_variables', 'paie_bulletins', 'paie_dsn_exports']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;
