/** Sortie d'un salarié : motifs et règles partagés entre l'écran et les actions serveur. */

/** Liste exacte de la contrainte SQL (migration 0063). */
export const MOTIFS_SORTIE = {
  LICENCIEMENT: "Licenciement",
  RUPTURE_CONVENTIONNELLE: "Rupture conventionnelle",
  FIN_PERIODE_ESSAI: "Fin de période d'essai",
  DEMISSION: "Démission",
  RUPTURE_ANTICIPEE: "Rupture anticipée",
  DEPART_RETRAITE: "Départ à la retraite",
  MISE_RETRAITE: "Mise à la retraite",
  DECES: "Décès",
} as const;
export type MotifSortie = keyof typeof MOTIFS_SORTIE;
export const estMotifSortie = (m: unknown): m is MotifSortie => typeof m === "string" && Object.hasOwn(MOTIFS_SORTIE, m);

/** Motifs qui posent « Préavis en cours » dans la GTA, de la saisie à la date de fin. */
const AVEC_PREAVIS: readonly MotifSortie[] = ["LICENCIEMENT", "RUPTURE_CONVENTIONNELLE", "DEMISSION"];
export const ouvrePreavis = (m: MotifSortie) => AVEC_PREAVIS.includes(m);

/** Portabilité de la mutuelle et de la prévoyance (L. 911-8) : elle suppose un droit au chômage, donc jamais pour ces motifs. */
const SANS_PORTABILITE: readonly MotifSortie[] = ["DEMISSION", "DEPART_RETRAITE", "MISE_RETRAITE", "DECES"];
/** `null` : terme d'un CDD ou d'une alternance, sans sortie enregistrée. */
export const ouvrePortabilite = (m: MotifSortie | null) => m === null || !SANS_PORTABILITE.includes(m);

/** « Rupture anticipée » n'a de sens que si le contrat a déjà une date de fin prévue (CDD, apprentissage, professionnalisation). */
export const motifPossible = (m: MotifSortie, finPrevue: string | null) => m !== "RUPTURE_ANTICIPEE" || finPrevue !== null;

/** « Effective » se déduit de la date de fin du contrat : le dernier jour reste un jour de présence. */
export const STATUTS_SORTIE = { EN_COURS: "En cours", EFFECTIVE: "Effective", ANNULEE: "Annulée" } as const;
export type StatutSortie = keyof typeof STATUTS_SORTIE;

export const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

/** Recherche sans casse ni accent : chaque mot saisi doit se trouver dans le nom, le prénom ou le matricule. */
const simple = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
export const correspondSalarie = (s: { nom: string; id: number }, saisie: string) => {
  const texte = simple(`${s.nom} ${s.id}`);
  return simple(saisie).split(/\s+/).every((mot) => texte.includes(mot));
};
