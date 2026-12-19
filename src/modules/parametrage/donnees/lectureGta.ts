import "server-only";
import { db } from "@/core/db";
import { baseJdr, estWeekEnd, joursFeries, type BaseJdr } from "./calendrier";
import type { Compensation, JourFerie, RegleMajoration } from "./typesGta";

/** Tranches de majoration des heures supplémentaires, par taux croissant. */
export async function lireMajorations(): Promise<RegleMajoration[]> {
  const { rows } = await db().query<{ id: number; tranche: string; taux: number; compensation: Compensation }>(
    `select id, tranche, taux_majoration::float8 as taux, compensation
       from public.gta_regles_majoration
      order by taux_majoration, id`,
  );
  return rows;
}

/** Jours fériés, ponts et fermetures d'une année, dans l'ordre du calendrier. */
export async function lireJoursFeries(annee: number): Promise<JourFerie[]> {
  const { rows } = await db().query<JourFerie>(
    `select id, date_ferie::text as date, libelle, est_fictif_ou_pont as pont
       from public.gta_jours_feries
      where date_ferie >= make_date($1, 1, 1) and date_ferie < make_date($1 + 1, 1, 1)
      order by date_ferie`,
    [annee],
  );
  return rows;
}

/**
 * Base du calcul des JDR de l'année : fériés tombant du lundi au vendredi lus dans `gta_jours_feries`, hors ponts et
 * fermetures ; année absente de la table : fériés légaux calculés (même règle que les compteurs de la GTA).
 */
export async function lireBaseJdr(annee: number): Promise<BaseJdr> {
  const { rows } = await db().query<{ total: number; ouvres: number }>(
    `select count(*)::int as total, count(*) filter (where extract(isodow from date_ferie) < 6)::int as ouvres
       from public.gta_jours_feries
      where not est_fictif_ou_pont and extract(year from date_ferie) = $1`,
    [annee],
  );
  const feries = rows[0].total > 0 ? rows[0].ouvres : [...joursFeries(annee).keys()].filter((n) => !estWeekEnd(n)).length;
  return baseJdr(annee, feries);
}
