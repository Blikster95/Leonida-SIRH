-- GTA : période de référence des RTT alignée sur l'année civile (1er janvier → 31 décembre), comme les JDR.
-- Les RTT sont utilisables jusqu'au 31/12 de l'année en cours ; sauf placement sur le CET, le reliquat est perdu
-- au 1er janvier suivant. Règles : src/modules/gta/donnees/reglesRepos.ts.
--
-- Transition des tranches RTT calculées de l'ancien découpage (1er juin N → 31 mai N+1, valables jusqu'au 31/12 N+1) :
-- chacune devient l'année civile de son début (acquis, ajustements et prises conservés). La tranche reprise à la mise
-- en service (1er juin 2025 → 31 mai 2026) garde ses bornes : elle expire déjà au 31/12/2026.
-- Rejouable : une tranche déjà convertie commence le 1er janvier et n'est plus visée.
update public.gta_compteurs_repos r
   set periode_debut = make_date(extract(year from r.periode_debut)::int, 1, 1),
       periode_fin   = make_date(extract(year from r.periode_debut)::int, 12, 31),
       expire_le     = make_date(extract(year from r.periode_debut)::int, 12, 31),
       maj_le        = now()
 where r.compteur = 'RTT'
   and not r.reprise
   and r.perdu is null
   and extract(month from r.periode_debut) = 6
   and extract(day from r.periode_debut) = 1
   and not exists (
     select 1 from public.gta_compteurs_repos x
      where x.id_collaborateur = r.id_collaborateur and x.compteur = 'RTT'
        and x.periode_debut = make_date(extract(year from r.periode_debut)::int, 1, 1)
   );
