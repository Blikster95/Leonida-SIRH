/** Filtres du tableau de bord RH, portés par l'adresse. Règles pures, partagées serveur / navigateur. */
import { DATE_ISO } from "@/core/outils";

export const VUE_GLOBALE = "/vue-globale";

export const GRAPHIQUES = { barres: "Barres", donut: "Donut", courbe: "Courbe", pyramide: "Pyramide" } as const;
export type Graphique = keyof typeof GRAPHIQUES;

/** Indicateurs (CDC 9.5) et graphiques pertinents pour chacun ; le premier est affiché par défaut. */
export const INDICATEURS = {
  effectif: { libelle: "Effectif total et répartition par type de contrat", graphiques: ["barres", "donut", "courbe"] },
  ages: { libelle: "Pyramide des âges", graphiques: ["pyramide", "barres"] },
  services: { libelle: "Répartition par service", graphiques: ["barres", "donut"] },
  anciennete: { libelle: "Ancienneté moyenne par service et classification", graphiques: ["barres", "courbe"] },
  precaires: { libelle: "Taux de précaires (CDD, stage, alternance)", graphiques: ["donut", "barres", "courbe"] },
  sorties: { libelle: "Nombre de sorties", graphiques: ["donut", "barres", "courbe"] },
} as const satisfies Record<string, { libelle: string; graphiques: readonly Graphique[] }>;
export type Indicateur = keyof typeof INDICATEURS;
/** Tableau de bord d'un manager : sans la pyramide des âges, qui révélerait l'âge de chacun dans une petite équipe. */
export const indicateursDe = (equipe: boolean): Indicateur[] => (Object.keys(INDICATEURS) as Indicateur[]).filter((i) => !equipe || i !== "ages");
export const graphiquesDe = (i: Indicateur): readonly Graphique[] => INDICATEURS[i].graphiques;

/** Valeur du filtre `site` pour les salariés sans site renseigné. */
export const SANS_SITE = "aucun";
export const DATE_MIN = "1980-01-01";

export type Choix = { valeur: string; libelle: string };
export type ChoixFiltres = { service: Choix[]; contrat: Choix[]; categorie: Choix[]; site: Choix[] };
export const AXES = ["service", "contrat", "categorie", "site"] as const;
export type Axe = (typeof AXES)[number];
export const LIBELLES_AXES: Record<Axe, string> = { service: "Service", contrat: "Type de contrat", categorie: "Classification", site: "Site" };

/** Noms des paramètres de l'adresse, dans l'ordre. */
export const PARAMETRES = ["indicateur", "graphique", ...AXES, "du", "au"] as const;
export type Parametres = Partial<Record<(typeof PARAMETRES)[number], string | string[]>>;

export type Filtres = Record<Axe, string | null> & {
  indicateur: Indicateur;
  graphique: Graphique;
  /** Début de la période : départ des courbes et des variations. */
  du: string;
  /** Date d'observation : tous les effectifs sont comptés ce jour-là. */
  au: string;
};

const iso = (d: Date) => d.toISOString().slice(0, 10);
const estDate = (v: string) => DATE_ISO.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && iso(new Date(`${v}T00:00:00Z`)) === v;

/** Même jour, `mois` mois plus tôt (dernier jour du mois s'il n'existe pas). */
export function reculer(date: string, mois: number): string {
  const [a, m, j] = date.split("-").map(Number);
  const dernier = new Date(Date.UTC(a, m - mois, 0)).getUTCDate();
  return iso(new Date(Date.UTC(a, m - 1 - mois, Math.min(j, dernier))));
}

export const formaterDate = (d: string) => d.split("-").reverse().join("/");

/**
 * Filtres de l'adresse, limités aux valeurs existantes. À défaut : situation du jour et 12 mois d'historique. Une valeur
 * inconnue (dates futures ou inversées, indicateur fermé au compte, graphique sans rapport avec l'indicateur…) est ignorée et citée dans `ignores`.
 */
export function resoudreFiltres(p: Parametres, choix: ChoixFiltres, aujourdhui: string, indicateurs: readonly Indicateur[]): { filtres: Filtres; ignores: string[] } {
  const ignores: string[] = [];
  const lire = <T extends string>(cle: (typeof PARAMETRES)[number], valide: (v: string) => boolean): T | null => {
    const v = p[cle];
    if (v === undefined || v === "") return null;
    if (typeof v === "string" && valide(v)) return v as T;
    ignores.push(cle);
    return null;
  };
  const indicateur = lire<Indicateur>("indicateur", (v) => (indicateurs as readonly string[]).includes(v)) ?? "effectif";
  const graphique = lire<Graphique>("graphique", (v) => (graphiquesDe(indicateur) as readonly string[]).includes(v)) ?? graphiquesDe(indicateur)[0];
  const axes = Object.fromEntries(AXES.map((a) => [a, lire(a, (v) => choix[a].some((c) => c.valeur === v))])) as Record<Axe, string | null>;
  const au = lire("au", (v) => estDate(v) && v >= DATE_MIN && v <= aujourdhui) ?? aujourdhui;
  const du = lire("du", (v) => estDate(v) && v >= DATE_MIN && v < au) ?? reculer(au, 12);
  return { filtres: { indicateur, graphique, ...axes, du, au }, ignores };
}

/** Paramètres complets d'un jeu de filtres (dates comprises), pour les exports. */
export const versParametres = (f: Filtres): Record<string, string> =>
  Object.fromEntries(PARAMETRES.map((k) => [k, f[k] ?? ""]).filter(([, v]) => v !== ""));

/** Filtres actifs en clair, communs à l'écran et aux trois exports. */
export const filtresEnClair = (f: Filtres, choix: ChoixFiltres): [string, string][] => [
  ...(f.indicateur === "sorties"
    ? ([["Sorties du", formaterDate(f.du)], ["Au", formaterDate(f.au)]] as [string, string][])
    : ([["Situation au", formaterDate(f.au)], ["Évolution depuis le", formaterDate(f.du)]] as [string, string][])),
  ...AXES.map((a): [string, string] => [LIBELLES_AXES[a], f[a] === null ? "Tous" : (choix[a].find((c) => c.valeur === f[a])?.libelle ?? f[a])]),
];
