-- Étape 63 : module Parcours, sortie d'un salarié (onglet « Sortie »).
-- Uniquement additive et rejouable. Aucune donnée existante n'est modifiée. À appliquer AVANT d'utiliser l'onglet, qui l'indique sinon.

-- 1. Suivi des sorties. La date de fin EN VIGUEUR reste celle du contrat (adp_periodes_contrat.date_fin, recopiée dans
--    collaborateurs.date_fin_contrat) : elle est toujours relue là, jamais ici.
create table if not exists public.parcours_sorties (
  id                bigint generated always as identity primary key,
  id_collaborateur  integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  -- Période de contrat qui a reçu la date de fin ; vide si elle est supprimée ensuite dans l'ADP.
  id_periode        bigint references public.adp_periodes_contrat (id) on delete set null,
  motif             text not null constraint parcours_sorties_motif_chk check (motif in (
                      'LICENCIEMENT', 'RUPTURE_CONVENTIONNELLE', 'FIN_PERIODE_ESSAI', 'DEMISSION', 'RUPTURE_ANTICIPEE',
                      'DEPART_RETRAITE', 'MISE_RETRAITE', 'DECES')),
  -- « Effective » ne s'enregistre pas : une sortie en cours le devient d'elle-même le lendemain de la date de fin du contrat.
  statut            text not null default 'EN_COURS' constraint parcours_sorties_statut_chk check (statut in ('EN_COURS', 'ANNULEE')),
  date_saisie       date not null default (now() at time zone 'Europe/Paris')::date,
  saisie_par        integer references public.collaborateurs (id_collaborateur) on delete set null,
  -- Trace de la date saisie, pour signaler un contrat modifié depuis. Ce n'est pas la date de sortie qui fait foi.
  date_fin_saisie   date not null,
  -- Date de fin du contrat avant la sortie (CDD, alternance), rétablie en cas d'annulation ; vide sinon.
  ancienne_date_fin date,
  -- « Préavis en cours » posé dans la GTA pour cette sortie.
  id_preavis        integer references public.gta_demandes (id) on delete set null,
  annulee_par       integer references public.collaborateurs (id_collaborateur) on delete set null,
  annulee_le        timestamptz,
  constraint parcours_sorties_annulation_chk check ((statut = 'ANNULEE') = (annulee_le is not null))
);
-- Une seule sortie en cours par contrat (un ancien salarié revenu peut repartir).
create unique index if not exists parcours_sorties_en_cours_uidx on public.parcours_sorties (id_periode) where statut = 'EN_COURS';
create index if not exists parcours_sorties_collaborateur_idx on public.parcours_sorties (id_collaborateur);
create index if not exists parcours_sorties_preavis_idx on public.parcours_sorties (id_preavis);
create index if not exists parcours_sorties_saisie_par_idx on public.parcours_sorties (saisie_par);
create index if not exists parcours_sorties_annulee_par_idx on public.parcours_sorties (annulee_par);
alter table public.parcours_sorties enable row level security;
revoke all on public.parcours_sorties from anon, authenticated;

-- 2. GTA : motif de présence « Préavis en cours » (PREAVIS). Liste identique à celle de la migration 0018.
alter table public.gta_demandes drop constraint if exists gta_demandes_type_demande_check;
alter table public.gta_demandes add constraint gta_demandes_type_demande_check check (type_demande in (
  'CP', 'RTT', 'CET', 'RECUPERATION', 'REPOS_COMPENSATEUR', 'RCE',
  'MARIAGE_SALARIE', 'MARIAGE_FAMILLE', 'DECES_FAMILLE', 'ENFANT_MALADE', 'PROCHE_AIDANT', 'ACCORD_HANDICAP',
  'CONTRAT_ECOLE', 'FORMATION_PAYEE', 'BILAN_COMPETENCES',
  'TELETRAVAIL', 'MALADIE', 'ABSENCE_REMUNEREE', 'ABSENCE_NON_REMUNEREE',
  'GARDE_NATIONALE_PAYEE', 'GARDE_NATIONALE_NON_PAYEE', 'FORMATION_POMPIER', 'CONGE_SABBATIQUE',
  'HEURES_SUP', 'PREAVIS'
));

-- 3. Journal d'audit : sortie enregistrée, sortie annulée. Liste identique à celle des migrations 0045, 0047, 0048, 0055 à 0057, 0059,
--    0061 et 0062, pour que les rejouer reste possible dès qu'une telle ligne existe.
alter table public.security_audit_logs drop constraint if exists security_audit_logs_action_chk;
alter table public.security_audit_logs add constraint security_audit_logs_action_chk check (action in (
  'LOGIN_SUCCESS', 'LOGIN_FAILED', 'ACCOUNT_LOCKED', 'LOGOUT_IDLE', 'PROXY_START', 'PROXY_STOP', 'PROXY_ACTION',
  'PASSWORD_CHANGED', 'TWO_FACTOR_ENABLED', 'TWO_FACTOR_DISABLED', 'SENSITIVE_FIELD_REVEAL', 'ROLE_CHANGED', 'EXPORT_AUDIT_CSV',
  'RGPD_EXPORT', 'RGPD_ERASURE', 'RGPD_PURGE', 'PAYROLL_VARIABLES_CHANGED', 'PAYROLL_PERIOD_VALIDATED',
  'PAYROLL_DSN_EXPORTED', 'EXPORT_DASHBOARD',
  'EMPLOYEE_CREATED', 'ACTIVATION_LINK_CREATED', 'ACTIVATION_LINK_REVOKED', 'ACCOUNT_ACTIVATED', 'EMPLOYEE_HIRE_CANCELLED',
  'EMPLOYEE_EXIT_RECORDED', 'EMPLOYEE_EXIT_CANCELLED', 'EXPORT_MONTHLY_VARIABLES'
));
