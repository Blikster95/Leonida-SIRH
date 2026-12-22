import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import type { JourFerme } from "./calendrier";
import { estFreelance } from "./eligibilite";
import { SQL_HORAIRE, type HoraireCycle } from "./horaires";

type Requeteur = Pick<PoolClient, "query">;

/** Horaire du cycle actuel d'un salarié ; null pour un freelance (hors salariat, sans horaire collectif). */
export async function lireHoraireSalarie(idCollaborateur: number): Promise<HoraireCycle | null> {
  const { rows } = await db().query<HoraireCycle & { typeContrat: string | null }>(
    `select c.type_contrat as "typeContrat", ${SQL_HORAIRE}
       from public.collaborateurs c
       join public.gta_cycles_travail g on g.code = c.cycle_travail
      where c.id_collaborateur = $1`,
    [idCollaborateur],
  );
  return rows[0] && !estFreelance({ typeContrat: rows[0].typeContrat ?? "" }) ? rows[0] : null;
}

/**
 * Tous les jours non travaillés paramétrés, pour le calcul des jours ouvrés (`Fermetures` du calendrier).
 * Les fériés légaux y figurent aussi : le calendrier les calcule de toute façon, le doublon est sans effet.
 */
export async function lireFermetures(q: Requeteur = db()): Promise<JourFerme[]> {
  const { rows } = await q.query<JourFerme>(
    "select date_ferie::text as date, libelle from public.gta_jours_feries order by date_ferie",
  );
  return rows;
}
