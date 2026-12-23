-- RGPD, module Formation : effacement d'un salarié (art. 17). Rejouable.
--   23 clés étrangères formation_* vers `collaborateurs`, sans « on delete », faisaient échouer `rgpd_effacer_salarie` et la purge à 3 ans.
--   1. Supprimé avec le salarié : besoins, demandes d'inscription, souhaits, notes, attestations, propositions jamais publiées.
--   2. Conservé sans identité : formations terminées (intitulé, dates, présence, certification, coût, service), pour que les bilans et
--      les budgets des années passées restent exacts ; modules e-learning publiés au catalogue.
--   3. Détaché : quand le salarié n'est que l'auteur, le valideur ou le chargé d'une donnée d'autrui, la référence est vidée.
--   Exception (art. 17 §3 b et e) : aucune suppression pendant le contrat ni les 3 ans qui suivent (`rgpd_effacer_salarie`). Les
--   attestations et les obligations de formation restent donc complètes et nominatives pendant toute cette durée.

/* ---------- 1. Clés étrangères ---------- */

alter table public.formation_realisations   alter column id_collaborateur drop not null;
alter table public.formation_propositions   alter column id_auteur        drop not null;
alter table public.formation_besoins        alter column id_demandeur     drop not null;
alter table public.formation_notes_demandes alter column id_auteur        drop not null;
comment on column public.formation_realisations.id_collaborateur is
  'null : formation terminée d''un ancien salarié dont les données ont été effacées (RGPD, art. 17).';

do $$
declare
  x record;
  ancienne record;
begin
  for x in select * from (values
    ('formation_equipe',                'id_collaborateur',    'cascade'),
    ('formation_demandes_inscription',  'id_collaborateur',    'cascade'),
    ('formation_besoins_beneficiaires', 'id_collaborateur',    'cascade'),
    ('formation_realisations',          'id_collaborateur',    'set null'),
    ('formation_realisations',          'id_charge',           'set null'),
    ('formation_formations',            'id_auteur',           'set null'),
    ('formation_formations',            'created_by',          'set null'),
    ('formation_propositions',          'id_auteur',           'set null'),
    ('formation_propositions',          'id_valideur_manager', 'set null'),
    ('formation_supports',              'id_auteur',           'set null'),
    ('formation_historique',            'id_auteur',           'set null'),
    ('formation_niveaux',               'id_auteur',           'set null'),
    ('formation_notes_demandes',        'id_auteur',           'set null'),
    ('formation_notes_demandes',        'id_valideur_manager', 'set null'),
    ('formation_notes_demandes',        'valide_manager_par',  'set null'),
    ('formation_notes_demandes',        'valide_rh_par',       'set null'),
    ('formation_notes_historique',      'id_auteur',           'set null'),
    ('formation_besoins',               'id_demandeur',        'set null'),
    ('formation_besoins',               'id_valideur_manager', 'set null'),
    ('formation_besoins',               'id_charge',           'set null'),
    ('formation_budgets',               'modifie_par',         'set null'),
    ('formation_niveaux_attendus',      'id_auteur',           'set null'),
    ('formation_justificatifs',         'id_auteur',           'set null')
  ) v (nom_table, colonne, regle) loop
    -- Clé retrouvée par sa colonne : son nom a été choisi par PostgreSQL. Rien à faire si la règle est déjà la bonne (rejeu).
    select c.conname, c.confdeltype into ancienne
      from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and c.conkey = array[a.attnum]
     where c.contype = 'f' and c.conrelid = format('public.%I', x.nom_table)::regclass
       and c.confrelid = 'public.collaborateurs'::regclass and a.attname = x.colonne;
    continue when ancienne.confdeltype = case x.regle when 'cascade' then 'c' else 'n' end;
    if ancienne.conname is not null then
      execute format('alter table public.%I drop constraint %I', x.nom_table, ancienne.conname);
    end if;
    execute format('alter table public.%I add constraint %I foreign key (%I) references public.collaborateurs (id_collaborateur) on delete %s',
      x.nom_table, x.nom_table || '_' || x.colonne || '_fkey', x.colonne, x.regle);
  end loop;
end $$;

/* ---------- 2. Nettoyage avant suppression ---------- */

-- Déclencheur, et non ajout à `rgpd_supprimer_salarie` : il vaut pour l'effacement demandé comme pour la purge à 3 ans, et rejouer la
-- migration 0048 seule ne le retire pas. Il traite ce que les clés étrangères ne voient pas : textes libres, noms recopiés,
-- fichiers, traces. Les matricules libérés étant réattribués, aucune trace ne doit garder l'ancien numéro.
create or replace function public.rgpd_effacer_formation() returns trigger
language plpgsql set search_path = '' as $$
declare
  p_id constant integer := old.id_collaborateur;
  nom_entier constant text := '\m' || regexp_replace(old.prenom || ' ' || old.nom, '([^[:alnum:][:space:]])', '\\\1', 'g') || '(?!\w)';
  besoins bigint[];
  inscriptions bigint[];
  propositions bigint[];
  publiees bigint[];
  terminees bigint[];
  abandonnees bigint[];
  demandes_notes bigint[];
  notes bigint[];
begin
  -- Besoins qui ne concernent personne d'autre, et brouillons du salarié. Un besoin partagé reste, sans lui.
  select coalesce(array_agg(b.id), '{}') into besoins from public.formation_besoins b
   where (b.id_demandeur = p_id and b.statut = 'BROUILLON')
      or ((b.id_demandeur = p_id
           or exists (select 1 from public.formation_besoins_beneficiaires x where x.id_besoin = b.id and x.id_collaborateur = p_id))
          and not exists (select 1 from public.formation_besoins_beneficiaires x where x.id_besoin = b.id and x.id_collaborateur <> p_id));
  select coalesce(array_agg(id), '{}') into inscriptions from public.formation_demandes_inscription where id_collaborateur = p_id;
  select coalesce(array_agg(p.id) filter (where not p.publiee), '{}'), coalesce(array_agg(p.id) filter (where p.publiee), '{}')
    into propositions, publiees
    from (select a.id, a.id_formation is not null or exists (select 1 from public.formation_formations f where f.id_proposition = a.id) as publiee
            from public.formation_propositions a where a.id_auteur = p_id) p;
  select coalesce(array_agg(id) filter (where statut = 'TERMINE'), '{}'), coalesce(array_agg(id) filter (where statut <> 'TERMINE'), '{}')
    into terminees, abandonnees from public.formation_realisations where id_collaborateur = p_id;
  select coalesce(array_agg(id), '{}') into demandes_notes from public.formation_notes_demandes where id_collaborateur = p_id;
  select coalesce(array_agg(id), '{}') into notes from public.formation_notes_historique where id_collaborateur = p_id;

  -- Historique : lignes des dossiers supprimés et consultations de ses données. NOTE_RETOUR porte le numéro d'une note, les autres
  -- actions NOTE celui d'une demande.
  delete from public.formation_historique h
   where (h.objet = 'BESOIN' and h.id_objet = any (besoins))
      or (h.objet = 'INSCRIPTION' and h.id_objet = any (inscriptions))
      or (h.objet = 'PROPOSITION' and h.id_objet = any (propositions))
      or (h.objet = 'REALISATION' and h.id_objet = any (abandonnees))
      or (h.objet = 'NOTE' and h.id_objet = any (case when h.action = 'NOTE_RETOUR' then notes else demandes_notes end))
      or (h.objet = 'CONSULTATION' and h.id_objet = p_id);
  -- Dossiers conservés : l'action et la date restent, sans commentaire ni nom de fichier.
  update public.formation_historique h
     set commentaire = null,
         ancienne = case when h.action like 'JUSTIFICATIF%' or h.action like 'SUPPORT%' then null else h.ancienne end,
         nouvelle = case when h.action like 'JUSTIFICATIF%' or h.action like 'SUPPORT%' then null else h.nouvelle end
   where (h.objet = 'REALISATION' and h.id_objet = any (terminees)) or (h.objet = 'PROPOSITION' and h.id_objet = any (publiees));
  -- Matricule recopié dans la trace : exports faits par lui, formations dont il était chargé.
  update public.formation_historique set id_objet = 0 where objet = 'EXPORT' and id_objet = p_id;
  update public.formation_historique set nouvelle = null where action = 'AFFECTATION_CHARGE' and nouvelle = p_id::text;

  -- Notifications d'autrui dont le lien ouvre un dossier supprimé.
  delete from public.alertes a
   where a.module = 'FORMATION'
     and ((substring(a.lien from '[?&]besoin=([0-9]{1,15})(?:&|$)'))::bigint = any (besoins)
       or (substring(a.lien from '[?&]proposition=([0-9]{1,15})(?:&|$)'))::bigint = any (propositions));

  -- Fichiers : attestations, feuilles d'émargement et certificats sont nominatifs, donc jamais conservés.
  delete from public.formation_justificatifs where id_realisation = any (terminees);
  delete from public.formation_supports where id_realisation = any (terminees);
  delete from public.formation_supports_consultes where id_realisation = any (terminees);
  update public.formation_realisations set id_collaborateur = null, resultat = null, motif_arret = null where id = any (terminees);
  delete from public.formation_realisations where id = any (abandonnees);
  delete from public.formation_demandes_inscription where id = any (inscriptions);
  delete from public.formation_besoins where id = any (besoins);
  delete from public.formation_propositions where id = any (propositions);
  update public.formation_propositions set commentaire_manager = null, commentaire_rh = null where id = any (publiees);

  -- Note d'un autre salarié qui attendait sa validation : elle passe à l'étape RH au lieu de rester bloquée.
  update public.formation_notes_demandes set statut = 'EN_ATTENTE_RH'
   where id_valideur_manager = p_id and statut = 'EN_ATTENTE_MANAGER';

  -- Nom recopié en toutes lettres.
  update public.formation_formations set formateur = 'Ancien salarié' where origine = 'INTERNE' and formateur ~* nom_entier;
  update public.formation_notes_historique set valideurs = regexp_replace(valideurs, nom_entier, 'Ancien salarié', 'gi') where valideurs ~* nom_entier;
  update public.formation_historique
     set ancienne = regexp_replace(ancienne, nom_entier, 'Ancien salarié', 'gi'),
         nouvelle = regexp_replace(nouvelle, nom_entier, 'Ancien salarié', 'gi'),
         commentaire = regexp_replace(commentaire, nom_entier, 'Ancien salarié', 'gi')
   where concat_ws(' ', ancienne, nouvelle, commentaire) ~* nom_entier;
  return old;
end $$;
revoke all on function public.rgpd_effacer_formation() from public, anon, authenticated;

drop trigger if exists rgpd_effacer_formation on public.collaborateurs;
create trigger rgpd_effacer_formation before delete on public.collaborateurs
  for each row execute function public.rgpd_effacer_formation();
