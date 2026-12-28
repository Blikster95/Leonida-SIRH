/** Période de l'export en masse sans salarié choisi. Règles pures, partagées serveur / navigateur. */
import { DATE_ISO } from "@/core/outils";

/** Dates « AAAA-MM-JJ », bornes comprises. */
export type PeriodeExport = { debut: string; fin: string };
export const DATE_MIN = "1950-01-01";
export const DATE_MAX = "2099-12-31";

export const estDateExport = (v: unknown): v is string => {
  if (typeof v !== "string" || !DATE_ISO.test(v) || v < DATE_MIN || v > DATE_MAX) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

/** Mois entier d'une date. */
export function moisDe(jour: string): PeriodeExport {
  const [a, m] = jour.split("-").map(Number);
  return { debut: `${jour.slice(0, 7)}-01`, fin: new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10) };
}

/** Motif de refus de la période, ou null si elle est utilisable. */
export function refusPeriode(p: PeriodeExport | null | undefined): string | null {
  if (!estDateExport(p?.debut) || !estDateExport(p?.fin)) return "Indiquez une date de début et une date de fin valides.";
  return p.fin < p.debut ? "La date de fin doit être postérieure ou égale à la date de début." : null;
}
