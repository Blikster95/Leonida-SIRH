import "server-only";
import { db } from "@/core/db";
import { exigerSecurite } from "./droitsSecurite";
import type { Controle } from "./posture";

type Mesures = {
  candidaturesMois: number;
  cooptationsMois: number;
  candidaturesEchues: number;
  cooptationsEchues: number;
  salariesEchus: number;
  sansOrigine: number;
  aInformer: number;
  enRetard: number;
  decisionHumaine: boolean;
  tables: number;
  sansRls: number;
  droitsPublics: number;
  fonctionsPubliques: number;
};

/** État réel des garde-fous RGPD, lu en base ; null si la migration 0048 n'est pas appliquée. */
export async function lireEtatRgpd(): Promise<Controle[] | null> {
  await exigerSecurite();
  const pret = await db().query<{ ok: boolean }>("select to_regprocedure('public.rgpd_effacer_candidat(text)') is not null as ok");
  if (!pret.rows[0].ok) return null;
  const { rows } = await db().query<Mesures>(
    `with p as (select coalesce((select (valeur #>> '{}')::int from public.recrutement_parametres where cle = 'retention_candidatures_mois'), 24) as candidatures,
                       coalesce((select (valeur #>> '{}')::int from public.recrutement_parametres where cle = 'retention_mois'), 24) as cooptations),
          k as (select * from public.recrutement_candidatures where anonymisee_le is null and fusionnee_dans is null),
          t as (select c.oid, c.relkind, c.relrowsecurity from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')),
          r as (select oid from pg_roles where rolname in ('anon', 'authenticated'))
     select p.candidatures as "candidaturesMois", p.cooptations as "cooptationsMois",
            (select count(*)::int from public.recrutement_candidatures where anonymisee_le is null and dernier_contact_le < now() - make_interval(months => p.candidatures)) as "candidaturesEchues",
            (select count(*)::int from public.recrutement_cooptations where anonymisee_le is null and dernier_contact_le < now() - make_interval(months => p.cooptations)) as "cooptationsEchues",
            (select count(*)::int from public.collaborateurs where public.rgpd_echeance_salarie(date_fin_contrat) < (now() at time zone 'Europe/Paris')::date) as "salariesEchus",
            (select count(*)::int from k where origine_donnees is null) as "sansOrigine",
            (select count(*)::int from k where information_le is null and not information_attestee) as "aInformer",
            (select count(*)::int from k where information_le is null and not information_attestee and created_at < now() - interval '1 month') as "enRetard",
            exists (select 1 from pg_trigger where tgname = 'recrutement_decision_humaine_maj' and tgenabled = 'O') as "decisionHumaine",
            (select count(*)::int from t where relkind in ('r', 'p')) as tables,
            (select count(*)::int from t where relkind in ('r', 'p') and not relrowsecurity) as "sansRls",
            (select count(*)::int from t where exists (select 1 from r where has_table_privilege(r.oid, t.oid, 'select, insert, update, delete, truncate'))) as "droitsPublics",
            (select count(*)::int from pg_proc f where f.pronamespace = 'public'::regnamespace and (f.proname like 'rgpd%' or f.proname like '%purger%' or f.proname like '%anonymiser%')
                and exists (select 1 from r where has_function_privilege(r.oid, f.oid, 'execute'))) as "fonctionsPubliques"
       from p`,
  );
  const m = rows[0];
  const echus = m.candidaturesEchues + m.cooptationsEchues;
  const fermee = !m.sansRls && !m.droitsPublics && !m.fonctionsPubliques;
  return [
    {
      titre: "Conservation des candidats",
      etat: echus ? "A_VERIFIER" : "ACTIF",
      valeur: `Candidatures : ${m.candidaturesMois} mois après le dernier contact ; cooptations : ${m.cooptationsMois} mois`,
      detail: echus
        ? `${echus} dossier(s) à échéance : ils seront anonymisés à la prochaine ouverture du Recrutement par un profil recrutement.`
        : "Aucun dossier échu. Passé ce délai, les dossiers sont anonymisés et leurs fichiers supprimés à l'ouverture du Recrutement.",
    },
    {
      titre: "Conservation des salariés sortis",
      etat: m.salariesEchus ? "A_VERIFIER" : "ACTIF",
      valeur: "3 ans après la sortie, puis suppression",
      detail: m.salariesEchus
        ? `${m.salariesEchus} dossier(s) à échéance : supprimés à la prochaine ouverture d'un dossier salarié. S'ils restent affichés ici, une autre table de la base les utilise encore.`
        : "Aucun dossier échu. Durée à faire valider par le DPO : certains documents, comme le bulletin de paie, se gardent plus longtemps, hors du SIRH.",
    },
    {
      titre: "Information des candidats (art. 13 et 14)",
      etat: m.enRetard || m.sansOrigine ? "A_VERIFIER" : "ACTIF",
      valeur: `${m.aInformer} personne(s) à informer, dont ${m.enRetard} depuis plus d'un mois`,
      detail: m.sansOrigine
        ? `${m.sansOrigine} candidature(s) sans origine des données : à compléter dans leur fiche (Recrutement).`
        : "Origine des données renseignée pour toutes les candidatures en base.",
    },
    {
      titre: "Décision humaine (art. 22)",
      etat: m.decisionHumaine ? "ACTIF" : "A_VERIFIER",
      valeur: m.decisionHumaine ? "Obligatoire pour retenir ou refuser" : "Contrôle de la base désactivé",
      detail: "La base refuse toute décision finale sans la personne qui l'a validée.",
    },
    {
      titre: "Accès direct à la base",
      etat: fermee ? "ACTIF" : "A_VERIFIER",
      valeur: fermee
        ? `RLS active sur les ${m.tables} tables, aucun droit public`
        : `${m.sansRls} table(s) sans RLS, ${m.droitsPublics} avec un droit public, ${m.fonctionsPubliques} fonction(s) RGPD publique(s)`,
      detail: fermee
        ? "Avec la clé publique Supabase, aucune ligne n'est lisible. Les droits de chaque profil sont contrôlés par le serveur."
        : "Rejouez la migration 0048, qui referme ces accès.",
    },
  ];
}
