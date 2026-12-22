import "server-only";
import { db } from "@/core/db";
import type { Competence, DonneesEntretiens, ParametresEntretiens } from "./typesEntretiens";

/** Réglages et référentiel de compétences des entretiens, ou `null` si la migration 0043 n'a pas été appliquée. */
export async function lireDonneesEntretiens(): Promise<DonneesEntretiens | null> {
  const { rows: migree } = await db().query<{ ok: boolean }>("select to_regclass('public.entretiens_parametres') is not null as ok");
  if (!migree[0]?.ok) return null;
  const [parametres, competences] = await Promise.all([
    db().query<ParametresEntretiens>(
      `select echelle_max as "echelleMax", mapping_sur_10 as "mappingSur10", libelles_notes_json as "libellesNotes",
              libelles_eval_globale_json as "libellesEval", seuils_9box_json as seuils,
              delai_parcours_initial_mois as "delaiInitialMois", delai_parcours_periodique_ans as "delaiPeriodiqueAns",
              delai_etat_lieux_ans as "delaiEtatLieuxAns"
         from public.entretiens_parametres
        where id = 1`,
    ),
    db().query<Competence>(
      `select r.id, r.code, r.libelle, r.famille, r.actif,
              (select count(*)::int from public.entretiens_notes_competences n where n.id_competence = r.id) as utilisations
         from public.entretiens_competences_ref r
        order by r.actif desc, r.famille, r.libelle`,
    ),
  ]);
  return parametres.rows[0] ? { parametres: parametres.rows[0], competences: competences.rows } : null;
}
