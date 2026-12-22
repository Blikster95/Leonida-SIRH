/**
 * Horaire collectif et forfait annuel d'un cycle de travail (`public.gta_cycles_travail`, migration 0040).
 * Fonctions pures, partagées par le serveur et le navigateur. Heures au format « HH:MM ».
 */

/** Forfait annuel appliqué quand un cycle forfait jours n'en a pas encore (plafond légal, art. L3121-64). */
export const FORFAIT_ANNUEL_DEFAUT = 218;

export type HoraireCycle = {
  joursForfait: number | null;
  heureDebut: string | null;
  heureFin: string | null;
  pauseMin: number;
  plageFixeDebut: string | null;
  plageFixeFin: string | null;
};

/** Colonnes d'un cycle `g` relues dans la forme de `HoraireCycle`. */
export const SQL_HORAIRE = `g.jours_forfait_annuel as "joursForfait",
  to_char(g.heure_debut, 'HH24:MI') as "heureDebut", to_char(g.heure_fin, 'HH24:MI') as "heureFin",
  g.pause_dejeuner_min as "pauseMin",
  to_char(g.plage_fixe_debut, 'HH24:MI') as "plageFixeDebut", to_char(g.plage_fixe_fin, 'HH24:MI') as "plageFixeFin"`;

export const BORNES_HORAIRE = { pause: { min: 0, max: 240 }, forfait: { min: 1, max: 235 } } as const;

const HEURE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const enMinutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
/** « 09:00 » -> « 09h00 ». */
const lisible = (h: string) => h.replace(":", "h");

/** « 09h00 – 17h00 · Pause 60 min », ou « Forfait 218 j » ; null sans horaire renseigné. */
export function decrireHoraire(forfait: boolean, h: HoraireCycle): string | null {
  if (forfait) return `Forfait ${h.joursForfait ?? FORFAIT_ANNUEL_DEFAUT} j`;
  if (!h.heureDebut || !h.heureFin) return null;
  return `${lisible(h.heureDebut)} – ${lisible(h.heureFin)}${h.pauseMin > 0 ? ` · Pause ${h.pauseMin} min` : ""}`;
}

/** « Présence obligatoire 10h00 – 16h00 », ou null sans plage fixe. */
export const decrirePlageFixe = (forfait: boolean, h: HoraireCycle): string | null =>
  !forfait && h.plageFixeDebut && h.plageFixeFin ? `Présence obligatoire ${lisible(h.plageFixeDebut)} – ${lisible(h.plageFixeFin)}` : null;

/** Heures par semaine de l'horaire collectif (5 jours, pause déduite), ou null sans horaire. */
export const heuresSemaine = (h: Pick<HoraireCycle, "heureDebut" | "heureFin" | "pauseMin">): number | null =>
  h.heureDebut && h.heureFin ? (Math.max(0, enMinutes(h.heureFin) - enMinutes(h.heureDebut) - h.pauseMin) * 5) / 60 : null;

/** Contrôles de saisie (navigateur et serveur) : liste vide si l'horaire peut être enregistré. */
export function controlerHoraire(forfait: boolean, h: HoraireCycle): string[] {
  if (forfait) {
    const { min, max } = BORNES_HORAIRE.forfait;
    return h.joursForfait === null || !Number.isInteger(h.joursForfait) || h.joursForfait < min || h.joursForfait > max
      ? [`Le forfait annuel doit être un nombre entier compris entre ${min} et ${max} jours.`]
      : [];
  }
  const erreurs: string[] = [];
  const { min, max } = BORNES_HORAIRE.pause;
  if (!Number.isInteger(h.pauseMin) || h.pauseMin < min || h.pauseMin > max)
    erreurs.push(`La pause déjeuner doit être un nombre entier compris entre ${min} et ${max} minutes.`);
  const { heureDebut: d, heureFin: f, plageFixeDebut: pd, plageFixeFin: pf } = h;
  if ([d, f, pd, pf].some((x) => x !== null && !HEURE.test(x))) return [...erreurs, "Indiquez des heures valides."];
  if (!d !== !f) erreurs.push("Renseignez à la fois l'heure de début et l'heure de fin, ou aucune des deux.");
  else if (d && f && enMinutes(f) - enMinutes(d) <= h.pauseMin) erreurs.push("L'heure de fin doit suivre l'heure de début, pause comprise.");
  if (!pd !== !pf) erreurs.push("Renseignez le début et la fin de la plage fixe, ou laissez les deux vides.");
  else if (pd && pf) {
    if (pd >= pf) erreurs.push("La fin de la plage fixe doit suivre son début.");
    else if (!d || !f || pd < d || pf > f) erreurs.push("La plage fixe doit être comprise dans l'horaire collectif.");
  }
  return erreurs;
}
