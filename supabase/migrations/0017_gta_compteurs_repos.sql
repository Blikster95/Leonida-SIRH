-- Étape 17 : GTA, compteurs RTT (cycles horaires à RTT, ex. « 39H ») et Jours de repos (JDR, forfait jours),
-- calculés par la GTA à partir des périodes de contrat ADP (public.adp_periodes_contrat, avenants compris).
-- Règles : src/modules/gta/donnees/reglesRepos.ts ; synchronisation : src/modules/gta/donnees/repos.ts.
--
-- Une ligne = une tranche de droits : période de référence RTT (1er juin N → 31 mai N+1, valable jusqu'au 31/12/N+1)
-- ou année civile de JDR (valable jusqu'au 31/12). Solde d'une tranche = acquis + ajustement - consomme.
-- collaborateurs.solde_rtt reste le total disponible (somme des tranches non périmées), relu par l'ADP.
--
-- Rejouable : la table, le démarrage et la reprise des soldes ne sont posés qu'une seule fois.
do $$
declare
  ref_rtt integer := extract(year from current_date)::int - case when extract(month from current_date) < 6 then 1 else 0 end;
  annee   integer := extract(year from current_date)::int;
begin
  if to_regclass('public.gta_compteurs_repos') is not null then
    return;
  end if;

  create table public.gta_compteurs_repos (
    id_collaborateur integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
    compteur         text not null check (compteur in ('RTT', 'JDR')),
    periode_debut    date not null,
    periode_fin      date not null,
    expire_le        date not null,
    -- Droits calculés (recalculés à chaque synchronisation, sauf reprise et tranche périmée).
    acquis           numeric(6,2) not null default 0 check (acquis >= 0),
    -- Régularisations manuelles (Espace Expert), conservées lors des recalculs.
    ajustement       numeric(6,2) not null default 0,
    -- Jours pris (demandes RTT validées), débités de la tranche qui expire la première.
    consomme         numeric(6,2) not null default 0 check (consomme >= 0),
    -- Solde existant repris à la mise en service : jamais recalculé.
    reprise          boolean not null default false,
    -- Renseigné à l'expiration : reliquat perdu (la tranche ne compte plus dans le solde).
    perdu            numeric(6,2),
    maj_le           timestamptz not null default now(),
    primary key (id_collaborateur, compteur, periode_debut),
    constraint gta_compteurs_repos_dates_chk check (periode_fin >= periode_debut and expire_le >= periode_fin)
  );
  create index gta_compteurs_repos_actifs_idx on public.gta_compteurs_repos (id_collaborateur, expire_le) where perdu is null;

  -- Date de mise en service : premières acquisitions calculées (période RTT et année JDR en cours).
  create table public.gta_repos_demarrage (
    unique_ligne boolean primary key default true check (unique_ligne),
    rtt_depuis   date not null,
    jdr_depuis   date not null
  );
  insert into public.gta_repos_demarrage (rtt_depuis, jdr_depuis)
  values (make_date(ref_rtt, 6, 1), make_date(annee, 1, 1));

  -- Reprise des soldes RTT existants (cycle à RTT) : tranche « Acquis (N-1) » de la période de référence précédente,
  -- valable jusqu'au 31/12 qui suit sa clôture. Les acquisitions mensuelles reprennent au 1er juin de la période en cours.
  insert into public.gta_compteurs_repos (id_collaborateur, compteur, periode_debut, periode_fin, expire_le, acquis, reprise)
  select c.id_collaborateur, 'RTT', make_date(ref_rtt - 1, 6, 1), make_date(ref_rtt, 5, 31), make_date(ref_rtt, 12, 31),
         c.solde_rtt, true
    from public.collaborateurs c
    join public.gta_cycles_travail g on g.code = c.cycle_travail
   where not g.est_forfait_jours and g.rtt_annuels > 0 and c.solde_rtt > 0;

  -- Reprise des soldes des forfaits jours : JDR de l'année civile en cours (valables jusqu'au 31/12).
  insert into public.gta_compteurs_repos (id_collaborateur, compteur, periode_debut, periode_fin, expire_le, acquis, reprise)
  select c.id_collaborateur, 'JDR', make_date(annee, 1, 1), make_date(annee, 12, 31), make_date(annee, 12, 31),
         c.solde_rtt, true
    from public.collaborateurs c
    join public.gta_cycles_travail g on g.code = c.cycle_travail
   where g.est_forfait_jours and g.rtt_annuels > 0 and c.solde_rtt > 0;

  -- Temps plein 35h (aucun RTT) : les soldes RTT résiduels générés par erreur sont remis à 0, avec une trace.
  insert into public.gta_regularisations (id_collaborateur, compteur, ancienne_valeur, nouvelle_valeur, motif)
  select c.id_collaborateur, 'RTT', c.solde_rtt, 0, 'Remise à zéro automatique : cycle sans RTT ni JDR (temps plein 35h)'
    from public.collaborateurs c
    join public.gta_cycles_travail g on g.code = c.cycle_travail
   where not g.est_forfait_jours and g.rtt_annuels = 0 and c.solde_rtt <> 0;
  update public.collaborateurs c
     set solde_rtt = 0, updated_at = now()
    from public.gta_cycles_travail g
   where g.code = c.cycle_travail and not g.est_forfait_jours and g.rtt_annuels = 0 and c.solde_rtt <> 0;
end $$;

-- Même politique que les autres tables : aucun accès avec la clé publique, lecture côté serveur uniquement.
alter table public.gta_compteurs_repos enable row level security;
revoke all on public.gta_compteurs_repos from anon, authenticated;
alter table public.gta_repos_demarrage enable row level security;
revoke all on public.gta_repos_demarrage from anon, authenticated;
