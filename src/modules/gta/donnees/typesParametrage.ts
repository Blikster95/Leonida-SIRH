/** Types et bornes partagés (serveur et navigateur) de l'Espace Paramétrage. */

export const COMPENSATIONS = ["RECUPERATION", "PAIEMENT"] as const;
export type Compensation = (typeof COMPENSATIONS)[number];
export const LIBELLES_COMPENSATION: Record<Compensation, string> = {
  RECUPERATION: "Repos compensateur",
  PAIEMENT: "Paiement",
};

export type RegleMajoration = { id: number; tranche: string; taux: number; compensation: Compensation };

/** Jour non travaillé de `public.gta_jours_feries`. `pont` : fermeture ou pont employeur. */
export type JourFerie = { id: number; date: string; libelle: string; pont: boolean };

/** Années proposées au filtre et à la saisie du calendrier. */
export const ANNEES = [2026, 2027] as const;

export const BORNES = {
  libelle: { min: 2, max: 80 },
  taux: { min: 0, max: 300 },
} as const;
