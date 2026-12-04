-- Étape 3 : alertes multi-modules (ADP, GTA, Recrutement), une ligne par destinataire.
create table if not exists public.alertes (
  id              bigint generated always as identity primary key,
  id_destinataire integer not null references public.collaborateurs (id_collaborateur) on delete cascade,
  module          text not null check (module in ('ADP', 'GTA', 'RECRUTEMENT')),
  niveau          text not null check (niveau in ('ROUGE', 'ORANGE', 'VERT')),
  intitule        text not null check (char_length(intitule) between 1 and 200),
  -- Chemin interne uniquement (« /… », jamais « // » ni URL externe) : pas de redirection ouverte.
  lien            text not null check (lien ~ '^/([^/\\]|$)'),
  genere_le       timestamptz not null default now(),
  lu              boolean not null default false,
  -- Corbeille : renseigné à la suppression, purge définitive à J+30.
  deleted_at      timestamptz
);

create index if not exists alertes_destinataire_idx on public.alertes (id_destinataire, deleted_at, genere_le desc);
create index if not exists alertes_corbeille_idx on public.alertes (deleted_at) where deleted_at is not null;

alter table public.alertes enable row level security;
revoke all on public.alertes from anon, authenticated;

-- Exemples fictifs pour chaque compte, une seule fois (aucune alerte existante pour ce destinataire).
insert into public.alertes (id_destinataire, module, niveau, intitule, lien, genere_le, lu, deleted_at)
select a.id_collaborateur, e.module, e.niveau, e.intitule, e.lien, now() - e.age, e.lu,
       case when e.corbeille then now() - interval '2 days' end
  from public.comptes_acces a
 cross join (values
   ('GTA',         'ROUGE',  'Badgeage manquant hier',                             '/gta/badgeages',                    interval '35 minutes', false, false),
   ('ADP',         'ORANGE', 'Visite médicale à planifier pour un collaborateur',  '/administration/visites-medicales', interval '3 hours',   false, false),
   ('RECRUTEMENT', 'VERT',   'Nouvelle candidature reçue',                         '/recrutement/candidatures',         interval '1 day',     false, false),
   ('GTA',         'ORANGE', 'Demande de congés en attente de validation manager', '/gta/conges',                       interval '2 days',    true,  false),
   ('ADP',         'ROUGE',  'Contrat CDD arrivant à échéance dans 15 jours',      '/administration/contrats',          interval '4 days',    false, true)
 ) as e (module, niveau, intitule, lien, age, lu, corbeille)
 where not exists (select 1 from public.alertes x where x.id_destinataire = a.id_collaborateur);
