import "server-only";
import { db } from "@/core/db";
import { libelleCycle, type OptionCycle } from "./libellesCycles";

/**
 * Cycles proposés dans le menu déroulant : ceux actifs dans la GTA (lecture seule de gta_cycles_travail),
 * plus le cycle actuel du salarié s'il a été désactivé depuis, pour ne jamais l'afficher vide.
 */
export async function lireCyclesDisponibles(cycleActuel: string): Promise<OptionCycle[]> {
  const { rows } = await db().query<{ code: string; libelle: string; rtt_annuels: number }>(
    `select code, libelle, rtt_annuels::float8 from public.gta_cycles_travail
      where actif or code = $1 order by est_forfait_jours, heures_hebdo, code`,
    [cycleActuel],
  );
  return rows.map((r) => ({ code: r.code, libelle: libelleCycle(r.code, r.libelle, r.rtt_annuels) }));
}
