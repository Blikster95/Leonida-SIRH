-- Étape 30 : GTA, Lot 1 (Espace Utilisateur) : transfert automatique vers le CET en 1 clic.
-- Règles de calcul : src/modules/gta/donnees/reglesCet.ts (fonction pure, recontrôlée côté serveur).
--
-- Une ligne = un transfert : RTT (cycle horaire à RTT), JDR (forfait jours) et 5e semaine de CP (art. L. 3151-2 du
-- Code du travail : congés au-delà de 24 jours ouvrables, soit 20 jours ouvrés conservés), crédités 1 j pour 1 j au CET.
-- Plafonds par année civile, contrôlés ici en dernier rempart : 10 j transférés au total, dont 5 j de CP au plus.
-- Rejouable : `npm run db:migrate` réapplique toutes les migrations (aucune donnée saisie n'est écrasée).

create table if not exists public.gta_transferts_cet (
  id               serial primary key,
  -- Sans cascade : l'historique des transferts ne disparaît pas avec une fiche salarié.
  id_collaborateur integer not null references public.collaborateurs (id_collaborateur),
  -- Année civile du transfert (date de Paris), base des plafonds annuels.
  annee            integer not null check (annee between 2000 and 2100),
  jours_rtt        numeric(5,2) not null default 0 check (jours_rtt >= 0),
  jours_jdr        numeric(5,2) not null default 0 check (jours_jdr >= 0),
  jours_cp         numeric(5,2) not null default 0 check (jours_cp >= 0 and jours_cp <= 5),
  total            numeric(5,2) generated always as (jours_rtt + jours_jdr + jours_cp) stored,
  -- Solde CET avant et après le transfert (1 j transféré = 1 j crédité).
  cet_avant        numeric(6,2) not null check (cet_avant >= 0),
  cet_apres        numeric(6,2) not null,
  created_at       timestamptz not null default now(),
  constraint gta_transferts_cet_total_chk check (jours_rtt + jours_jdr + jours_cp > 0 and jours_rtt + jours_jdr + jours_cp <= 10),
  constraint gta_transferts_cet_credit_chk check (cet_apres = cet_avant + jours_rtt + jours_jdr + jours_cp),
  -- Arrondi à la demi-journée : sur le total des jours de repos (RTT et JDR répartis selon les tranches débitées) et sur les CP.
  constraint gta_transferts_cet_demi_journee_chk
    check ((jours_rtt + jours_jdr) * 2 = trunc((jours_rtt + jours_jdr) * 2) and jours_cp * 2 = trunc(jours_cp * 2))
);

create index if not exists gta_transferts_cet_annee_idx on public.gta_transferts_cet (id_collaborateur, annee);

-- Plafonds annuels : verrou propre au salarié (deux transferts simultanés passent l'un après l'autre),
-- puis contrôle du cumul de l'année civile. `total` (colonne générée) n'est pas encore calculé ici.
create or replace function public.gta_transferts_cet_plafonds() returns trigger
language plpgsql as $$
declare
  cumul    numeric;
  cumul_cp numeric;
begin
  perform pg_advisory_xact_lock(hashtext('gta_transferts_cet'), new.id_collaborateur);
  select coalesce(sum(t.jours_rtt + t.jours_jdr + t.jours_cp), 0), coalesce(sum(t.jours_cp), 0)
    into cumul, cumul_cp
    from public.gta_transferts_cet t
   where t.id_collaborateur = new.id_collaborateur and t.annee = new.annee;

  if cumul + new.jours_rtt + new.jours_jdr + new.jours_cp > 10 then
    raise exception using errcode = 'check_violation',
      message = format('Plafond annuel du CET dépassé : %s j déjà transférés en %s (10 j au plus).', cumul, new.annee);
  end if;
  if cumul_cp + new.jours_cp > 5 then
    raise exception using errcode = 'check_violation',
      message = format('Plafond annuel de la 5e semaine de CP dépassé : %s j déjà transférés en %s (5 j au plus).', cumul_cp, new.annee);
  end if;
  return new;
end $$;

drop trigger if exists gta_transferts_cet_plafonds on public.gta_transferts_cet;
create trigger gta_transferts_cet_plafonds
  before insert on public.gta_transferts_cet
  for each row execute function public.gta_transferts_cet_plafonds();

-- Même politique que les autres tables : aucun accès avec la clé publique, lecture côté serveur uniquement.
alter table public.gta_transferts_cet enable row level security;
revoke all on public.gta_transferts_cet from anon, authenticated;
revoke all on function public.gta_transferts_cet_plafonds() from public, anon, authenticated;
