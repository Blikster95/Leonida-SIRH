import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import type { JourFerme } from "./calendrier";
import type { Compensation, CycleTravail, JourFerie, RegleMajoration } from "./typesParametrage";

type Requeteur = Pick<PoolClient, "query">;

/** Cycles de travail, actifs d'abord. */
export async function lireCycles(): Promise<CycleTravail[]> {
  const { rows } = await db().query<{
    id: number;
    code: string;
    libelle: string;
    heures: string;
    rtt: string;
    forfait: boolean;
    actif: boolean;
  }>(
    `select id, code, libelle, heures_hebdo as heures, rtt_annuels as rtt, est_forfait_jours as forfait, actif
       from public.gta_cycles_travail
      order by actif desc, est_forfait_jours, heures_hebdo, libelle`,
  );
  return rows.map((l) => ({
    id: l.id,
    code: l.code,
    libelle: l.libelle,
    heuresHebdo: Number(l.heures),
    rttAnnuels: Number(l.rtt),
    forfaitJours: l.forfait,
    actif: l.actif,
  }));
}

/** Tranches de majoration des heures supplémentaires, par taux croissant. */
export async function lireMajorations(): Promise<RegleMajoration[]> {
  const { rows } = await db().query<{ id: number; tranche: string; taux: string; compensation: Compensation }>(
    `select id, tranche, taux_majoration as taux, compensation
       from public.gta_regles_majoration
      order by taux_majoration, id`,
  );
  return rows.map((l) => ({ ...l, taux: Number(l.taux) }));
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
 * Tous les jours non travaillés paramétrés, pour le calcul des jours ouvrés (`Fermetures` du calendrier).
 * Les fériés légaux y figurent aussi : le calendrier les calcule de toute façon, le doublon est sans effet.
 */
export async function lireFermetures(q: Requeteur = db()): Promise<JourFerme[]> {
  const { rows } = await q.query<JourFerme>(
    "select date_ferie::text as date, libelle from public.gta_jours_feries order by date_ferie",
  );
  return rows;
}
