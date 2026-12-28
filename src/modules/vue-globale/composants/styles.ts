/** Zone de la page dont les graphiques sont repris en image dans l'export PDF. */
export const ZONE_GRAPHIQUES = "graphiques-tableau-de-bord";

/** Bouton d'export, commun à la page (serveur) et aux boutons CSV / PDF (navigateur). */
/** Export principal (Excel), mis en avant ; CSV et PDF restent en contour. */
export const BOUTON_EXPORT_PRINCIPAL =
  "degrade-action inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50";
export const BOUTON_EXPORT =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-bord-champ px-4 text-sm font-medium hover:border-accent hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50";
