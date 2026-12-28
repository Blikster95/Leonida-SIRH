/** Indicateurs du tableau de bord regroupés par thème, et leur choix porté par l'adresse (`themes`, `kpi`). Règles pures, partagées serveur / navigateur. */
import { indicateursDe, type INDICATEURS } from "./filtres";
import { ecrireListe, lireListe, type Option } from "./selectionRecapitulatif";

/** `portee` : ce que couvrent les chiffres du thème. Seuls les effectifs suivent tous les filtres. */
export const THEMES = {
  effectifs: {
    titre: "Effectifs",
    module: "Administration du personnel",
    portee: "Suit tous les filtres",
    kpis: { effectif: "Effectif total", ages: "Âge moyen", services: "Service le plus important", anciennete: "Ancienneté moyenne", precaires: "Taux de précaires", sorties: "Nombre de sorties" } satisfies Record<keyof typeof INDICATEURS, string>,
  },
  temps: {
    titre: "Temps et absences",
    module: "GTA",
    portee: "Toute l'entreprise, sur la période",
    kpis: { absences: "Jours d'absence", maladie: "Jours d'arrêt maladie", teletravail: "Jours de télétravail", heuresSup: "Heures supplémentaires" },
  },
  recrutement: {
    titre: "Recrutement",
    module: "Recrutement",
    portee: "Toute l'entreprise, sur la période ; postes ouverts à ce jour",
    kpis: { postes: "Postes ouverts", delai: "Délai moyen de recrutement", sources: "Première source de candidatures", finalises: "Recrutements finalisés" },
  },
  formation: {
    titre: "Formation",
    module: "Formation",
    portee: "Toute l'entreprise, sur l'année civile",
    kpis: { budget: "Budget consommé", realisation: "Taux de réalisation", heures: "Heures de formation", planifiees: "Formations planifiées ou en cours" },
  },
  entretiens: {
    titre: "Entretiens",
    module: "Entretiens & Performance",
    portee: "Toute l'entreprise, campagnes ouvertes à ce jour",
    kpis: { campagnes: "Campagnes ouvertes", avancement: "Avancement des campagnes", restants: "Entretiens à signer" },
  },
} as const;
export type Theme = keyof typeof THEMES;
export type KpiDe<T extends Theme> = keyof (typeof THEMES)[T]["kpis"] & string;

/**
 * Thèmes ouverts au compte. `equipe` : manager limité à son équipe directe, donc aux seuls chiffres qui s'y restreignent ; le recrutement,
 * la formation et les entretiens sont des totaux de toute l'entreprise (leurs modules les refusent aussi, `verifierAccesIndicateursRh`).
 */
export const themesDe = (equipe: boolean): Theme[] => (equipe ? ["effectifs", "temps"] : (Object.keys(THEMES) as Theme[]));
export const porteeDe = (t: Theme, equipe: boolean): string =>
  !equipe ? THEMES[t].portee : t === "effectifs" ? "Votre équipe directe, suit tous les filtres" : "Votre équipe directe, sur la période";
export const kpisDe = (t: Theme, equipe: boolean): Option[] => {
  const ouverts: readonly string[] = indicateursDe(equipe);
  return Object.entries(THEMES[t].kpis)
    .map(([valeur, libelle]) => ({ valeur, libelle }))
    .filter((k) => t !== "effectifs" || ouverts.includes(k.valeur));
};
/** Clés de tous les indicateurs du compte, dans l'ordre d'affichage ; chacune est unique, tous thèmes confondus. */
export const tousKpis = (equipe: boolean) => themesDe(equipe).flatMap((t) => kpisDe(t, equipe).map((k) => k.valeur));

/** Paramètre `kpi` : absent, tous les indicateurs ; `aucun`, aucun ; sinon leurs clés, séparées par des virgules. */
export const lireKpis = (v: string | string[] | undefined, equipe: boolean) => lireListe(v, tousKpis(equipe));
/** Paramètre `themes` : catégories affichées, mêmes règles que `kpi`. */
export const lireThemes = (v: string | string[] | undefined, equipe: boolean) => {
  const { valeurs, ignore } = lireListe(v, themesDe(equipe));
  return { valeurs: valeurs as Theme[], ignore };
};
export const ecrireThemes = (themes: readonly Theme[], equipe: boolean) => ecrireListe(themes, themesDe(equipe));
/** Valeur du paramètre ; vide si tout est coché. */
export const ecrireKpis = (kpis: readonly string[], equipe: boolean) => ecrireListe(kpis, tousKpis(equipe));
