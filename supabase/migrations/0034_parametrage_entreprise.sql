-- Étape 34 : module transverse Paramétrage (src/modules/parametrage/) : fiche d'identité légale de l'entreprise.
-- Une seule ligne (id = 1), modifiable par les RH / Admin depuis /parametrage?onglet=entreprise.
-- Les cycles de travail restent dans public.gta_cycles_travail (clés étrangères de collaborateurs et adp_periodes_contrat),
-- désormais gérés depuis le module Paramétrage.
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations (aucune donnée saisie n'est écrasée).

create table if not exists public.parametrage_entreprise (
  id                    integer primary key default 1 check (id = 1),
  raison_sociale        text not null,
  secteur_activite      text not null,
  code_naf              text not null,
  convention_collective text not null,
  siren                 varchar(9) not null,
  siret                 varchar(14) not null,
  forme_juridique       text not null,
  adresse_siege         text not null,
  code_postal           varchar(10) not null,
  ville                 text not null,
  effectif_cible_pme    text not null,
  updated_at            timestamptz not null default now()
);

insert into public.parametrage_entreprise (
  id, raison_sociale, secteur_activite, code_naf, convention_collective, siren, siret,
  forme_juridique, adresse_siege, code_postal, ville, effectif_cible_pme
) values (
  1,
  'Leonida SAS',
  'Industrie et distribution agroalimentaire',
  '1089Z — Fabrication d''autres produits alimentaires n.c.a.',
  'IDCC 1513 — Activités de production des eaux embouteillées, boissons rafraîchissantes et bières / Agroalimentaire',
  '894512370',
  '89451237000018',
  'SAS (Société par Actions Simplifiée)',
  '14 Allée des Terroirs, Zone Agro-Logistique',
  '69007',
  'Lyon',
  'PME multi-services (30 à 250 salariés)'
) on conflict (id) do nothing;

alter table public.parametrage_entreprise enable row level security;
revoke all on public.parametrage_entreprise from anon, authenticated;
