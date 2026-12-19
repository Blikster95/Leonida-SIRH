/**
 * Horaire collectif et forfait annuel d'un cycle de travail (`public.gta_cycles_travail`, migration 0040).
 * Fonctions pures. Heures au format « HH:MM ». Réglage dans le module Paramétrage (onglet GTA).
 */

/** Forfait annuel appliqué quand un cycle forfait jours n'en a pas encore (plafond légal, art. L3121-64). */
export const FORFAIT_ANNUEL_DEFAUT = 218;

export type HoraireCycle = {
  forfait: boolean;
  joursForfait: number | null;
  heureDebut: string | null;
  heureFin: string | null;
  pauseMin: number;
  plageFixeDebut: string | null;
  plageFixeFin: string | null;
};

/** Colonnes d'un cycle `g` relues dans la forme de `HoraireCycle`. */
export const SQL_HORAIRE = `g.est_forfait_jours as forfait, g.jours_forfait_annuel as "joursForfait",
  to_char(g.heure_debut, 'HH24:MI') as "heureDebut", to_char(g.heure_fin, 'HH24:MI') as "heureFin",
  g.pause_dejeuner_min as "pauseMin",
  to_char(g.plage_fixe_debut, 'HH24:MI') as "plageFixeDebut", to_char(g.plage_fixe_fin, 'HH24:MI') as "plageFixeFin"`;

/** « 09:00 » -> « 09h00 ». */
const lisible = (h: string) => h.replace(":", "h");

/** « 09h00 – 17h00 · Pause 60 min » ou « Forfait 218 j — organisation autonome » ; null sans horaire renseigné. */
export function decrireHoraire(h: HoraireCycle): string | null {
  if (h.forfait) return `Forfait ${h.joursForfait ?? FORFAIT_ANNUEL_DEFAUT} j — organisation autonome`;
  if (!h.heureDebut || !h.heureFin) return null;
  return `${lisible(h.heureDebut)} – ${lisible(h.heureFin)}${h.pauseMin > 0 ? ` · Pause ${h.pauseMin} min` : ""}`;
}

/** « Présence obligatoire 10h00 – 16h00 », ou null sans plage fixe. */
export const decrirePlageFixe = (h: HoraireCycle): string | null =>
  !h.forfait && h.plageFixeDebut && h.plageFixeFin ? `Présence obligatoire ${lisible(h.plageFixeDebut)} – ${lisible(h.plageFixeFin)}` : null;

/** Horaire et plage fixe sur une ligne, pour le rappel au salarié ; null sans horaire. */
export const rappelHoraire = (h: HoraireCycle | null): string | null =>
  (h && [decrireHoraire(h), decrirePlageFixe(h)].filter(Boolean).join(" · ")) || null;
