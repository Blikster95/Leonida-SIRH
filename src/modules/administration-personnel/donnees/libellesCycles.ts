/** Cycle de travail proposé dans la fiche salarié (code issu de public.gta_cycles_travail). */
export type OptionCycle = { code: string; libelle: string };

/** Libellés français des 3 cycles de référence ; un cycle ajouté plus tard dans la GTA garde son propre libellé. */
const LIBELLES: Record<string, string> = {
  "35H": "Temps plein 35h (0 RTT/an)",
  "39H": "Temps plein 39h (10 RTT/an)",
  FORFAIT_JOURS: "Forfait jours — 218 j (12 RTT/an)",
};

export const libelleCycle = (code: string, libelleGta?: string | null, rttAnnuels?: number | null) =>
  LIBELLES[code] ??
  (libelleGta ? `${libelleGta}${rttAnnuels != null ? ` (${rttAnnuels.toLocaleString("fr-FR")} RTT/an)` : ""}` : code);
