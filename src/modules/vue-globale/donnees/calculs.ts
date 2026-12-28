/** Calcul des indicateurs RH, sans accès base. Aucune donnée nominative ni salariale n'en sort : effectifs et moyennes seulement. */
import { AXES, formaterDate, graphiquesDe, reculer, SANS_SITE, type ChoixFiltres, type Filtres, type Indicateur } from "./filtres";
import { THEMES } from "./themes";

/** Situation contractuelle sur un intervalle (bornes « AAAA-MM-JJ » incluses ; `fin` null : sans terme). */
export type Situation = { debut: string; fin: string | null; contrat: string; service: string; categorie: string | null; cadre: boolean | null; site: string | null };
export type Salarie = { naissance: string | null; anciennete: string; situations: Situation[] };

type Present = Situation & { naissance: string | null; anciennete: string };

/** `entier`, `decimal` (1 décimale), `pourcent` (déjà sur 100). */
export type FormatColonne = "texte" | "entier" | "decimal" | "pourcent" | /** Jours ou heures, au centième. */ "mesure";
/** Colonne déduite des autres (numéros de colonne) : formule dans l'export Excel. `somme` : colonnes 1 à la précédente ; `part` : sur la somme de `de`. */
export type Calcul = { type: "somme" } | { type: "part"; de: number } | { type: "taux"; de: number; sur: number };
/** `total` : la dernière ligne est le total. */
export type Tableau = { titre: string; colonnes: { libelle: string; format: FormatColonne; calcul?: Calcul }[]; lignes: (string | number | null)[][]; total?: boolean };
export type Chiffre = { libelle: string; valeur: string; detail?: string };
/** `source` : tableau et colonne qui portent les mêmes valeurs, dans le même ordre. */
export type Repartition = { titre: string; unite: string; source: { tableau: number; colonne: number }; donnees: { cle: string; valeur: number }[]; /** Ce qui est compté, au centre du donut. */ compte?: "salarié" | "sortie" };
export type Courbe = { titre: string; unite: string; dates: string[]; series: { nom: string; valeurs: (number | null)[] }[]; empile: boolean };
export type Pyramide = { titre: string; gauche: string; droite: string; lignes: { cle: string; gauche: number; droite: number }[] };
export type Resultat = {
  /** Message affiché à la place du graphique, et qui refuse l'export ; null s'il y a des données. */
  vide: string | null;
  chiffres: Chiffre[];
  /** Graphiques à afficher, selon `filtres.graphique`. */
  repartitions: Repartition[];
  courbe: Courbe | null;
  pyramide: Pyramide | null;
  tableaux: Tableau[];
  notes: string[];
};

export const CONTRATS = ["CDI", "CDD", "Alternance", "Stage", "Freelance"];
const PRECAIRES = ["CDD", "Stage", "Alternance"];
const NON_RENSEIGNE = "Non renseigné";

const jours = (de: string, a: string) => (Date.parse(`${a}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000;
const arrondir = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const moyenne = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const pct = (n: number, total: number) => (total ? arrondir((n / total) * 100) : 0);
export const nombre = (n: number, d = 0) => n.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
const signe = (n: number, d = 0) => `${n > 0 ? "+" : ""}${nombre(n, d)}`;
export const pluriel = (n: number, mot: string, plusieurs = `${mot}s`) => `${nombre(n)} ${Math.abs(n) > 1 ? plusieurs : mot}`;

/** Âge révolu à une date. */
export const ageAu = (naissance: string, date: string) =>
  Number(date.slice(0, 4)) - Number(naissance.slice(0, 4)) - (date.slice(5) < naissance.slice(5) ? 1 : 0);

const correspond = (s: Situation, f: Filtres) => {
  const valeurs = { service: s.service, contrat: s.contrat, categorie: s.categorie, site: s.site ?? SANS_SITE };
  return AXES.every((a) => f[a] === null || f[a] === valeurs[a]);
};

/** Salariés sous contrat à une date, filtrés : la situation retenue est la dernière commencée parmi celles en cours. */
export function presentsAu(salaries: readonly Salarie[], date: string, f: Filtres): Present[] {
  const presents: Present[] = [];
  for (const s of salaries) {
    let situation: Situation | null = null;
    for (const x of s.situations) {
      if (x.debut <= date && (x.fin === null || x.fin >= date) && (!situation || x.debut >= situation.debut)) situation = x;
    }
    if (situation && correspond(situation, f)) presents.push({ ...situation, naissance: s.naissance, anciennete: s.anciennete });
  }
  return presents;
}

/**
 * Sorties effectives (dernier jour dépassé) de `du` à `au` inclus, filtrées sur le dernier contrat. Un contrat suivi d'un autre dès le
 * lendemain (avenant, renouvellement, CDD puis CDI) n'est pas une sortie ; un jour d'écart en est une, comme dans `emploiContinu` de l'ADP.
 */
export function sortiesEntre(salaries: readonly Salarie[], f: Filtres, aujourdhui: string): { date: string; contrat: string }[] {
  return salaries.flatMap(({ situations }) =>
    situations.flatMap((s, i) => {
      const { fin } = s;
      if (fin === null || fin < f.du || fin > f.au || fin >= aujourdhui || !correspond(s, f)) return [];
      // À fins égales, seule la dernière situation compte.
      const suivie = situations.some((x, k) => k !== i && jours(fin, x.debut) <= 1 && (x.fin === null || x.fin > fin || (x.fin === fin && k > i)));
      return suivie ? [] : [{ date: fin, contrat: s.contrat }];
    }),
  );
}

/** Dates des courbes, de `du` à `au` : tous les mois jusqu'à 2 ans, tous les trimestres jusqu'à 6 ans, puis tous les ans. */
export function datesCourbe(du: string, au: string): string[] {
  const mois = jours(du, au) / 30.44;
  const pas = mois <= 25 ? 1 : mois <= 73 ? 3 : 12;
  const dates: string[] = [];
  for (let k = 0, d = au; d > du; k += pas, d = reculer(au, k)) dates.unshift(d);
  return [du, ...dates];
}

const ancienneteAu = (p: Present, date: string) => Math.max(0, jours(p.anciennete < p.debut ? p.anciennete : p.debut, date)) / 365.25;
const ancienneteMoyenne = (presents: Present[], date: string) => {
  const m = moyenne(presents.map((p) => ancienneteAu(p, date)));
  return m === null ? null : arrondir(m);
};
const tauxPrecaires = (presents: Present[]) => (presents.length ? pct(presents.filter((p) => PRECAIRES.includes(p.contrat)).length, presents.length) : null);
const ordreContrat = (c: string) => (CONTRATS.includes(c) ? CONTRATS.indexOf(c) : CONTRATS.length);

export function calculer(salaries: readonly Salarie[], f: Filtres, choix: ChoixFiltres, aujourdhui: string): Resultat {
  const presents = presentsAu(salaries, f.au, f);
  const avant = presentsAu(salaries, f.du, f);
  const total = presents.length;
  const depuis = `depuis le ${formaterDate(f.du)}`;
  const libelle = (axe: "service" | "categorie", v: string | null) => (v === null ? NON_RENSEIGNE : (choix[axe].find((c) => c.valeur === v)?.libelle ?? v));
  const r: Resultat = { vide: total ? null : "Aucun salarié pour ces filtres", chiffres: [], repartitions: [], courbe: null, pyramide: null, tableaux: [], notes: [] };
  const enCourbe = f.graphique === "courbe";
  const evolution = () => datesCourbe(f.du, f.au).map((date) => ({ date, presents: presentsAu(salaries, date, f) }));
  const tuileEffectif: Chiffre = { libelle: "Effectif", valeur: nombre(total), detail: `${signe(total - avant.length)} ${depuis}` };

  if (f.indicateur === "effectif") {
    const groupes = [...Map.groupBy(presents, (p) => p.contrat)].sort((a, b) => ordreContrat(a[0]) - ordreContrat(b[0]));
    const cdi = presents.filter((p) => p.contrat === "CDI").length;
    r.chiffres = [
      { ...tuileEffectif, libelle: "Effectif total" },
      { libelle: "Salariés en CDI", valeur: nombre(cdi), detail: `${nombre(pct(cdi, total), 1)} % de l'effectif` },
      { libelle: "Autres contrats", valeur: nombre(total - cdi), detail: `${nombre(pct(total - cdi, total), 1)} % de l'effectif` },
    ];
    if (enCourbe) {
      const points = evolution();
      const contrats = [...new Set(points.flatMap((x) => x.presents.map((p) => p.contrat)))].sort((a, b) => ordreContrat(a) - ordreContrat(b));
      const compter = (x: Present[], c: string) => x.filter((p) => p.contrat === c).length;
      r.courbe = { titre: "Évolution de l'effectif par type de contrat", unite: "", empile: true, dates: points.map((x) => x.date), series: contrats.map((c) => ({ nom: c, valeurs: points.map((x) => compter(x.presents, c)) })) };
      r.tableaux = [
        {
          titre: r.courbe.titre,
          colonnes: [{ libelle: "Date", format: "texte" }, ...contrats.map((c) => ({ libelle: c, format: "entier" as const })), { libelle: "Effectif total", format: "entier", calcul: { type: "somme" } }],
          lignes: points.map((x) => [formaterDate(x.date), ...contrats.map((c) => compter(x.presents, c)), x.presents.length]),
        },
      ];
    } else {
      r.repartitions = [{ titre: "Effectif par type de contrat", unite: "", source: { tableau: 0, colonne: 1 }, donnees: groupes.map(([cle, v]) => ({ cle, valeur: v.length })) }];
      r.tableaux = [tableauEffectif("Effectif par type de contrat", "Type de contrat", r.repartitions[0].donnees, total)];
    }
  }

  if (f.indicateur === "ages") {
    const connus = presents.filter((p) => p.naissance !== null);
    const ages = connus.map((p) => ageAu(p.naissance!, f.au));
    const m = moyenne(ages);
    const jeunes = ages.filter((a) => a < 30).length;
    const seniors = ages.filter((a) => a >= 55).length;
    r.chiffres = [
      tuileEffectif,
      { libelle: "Âge moyen", valeur: m === null ? "—" : `${nombre(arrondir(m), 1)} ans` },
      { libelle: "Moins de 30 ans", valeur: nombre(jeunes), detail: `${nombre(pct(jeunes, ages.length), 1)} % de l'effectif` },
      { libelle: "55 ans et plus", valeur: nombre(seniors), detail: `${nombre(pct(seniors, ages.length), 1)} % de l'effectif` },
    ];
    // Tranches de 5 ans contiguës, bornées à « Moins de 20 ans » et « 65 ans et plus ».
    const tranche = (a: number) => Math.min(65, Math.max(15, Math.floor(a / 5) * 5));
    const nommer = (t: number) => (t === 15 ? "Moins de 20 ans" : t === 65 ? "65 ans et plus" : `${t} à ${t + 4} ans`);
    const bornes = ages.map(tranche);
    const lignes: { cle: string; cadres: number; autres: number }[] = [];
    if (ages.length) {
      for (let t = Math.min(...bornes); t <= Math.max(...bornes); t += 5) {
        const groupe = connus.filter((_, i) => bornes[i] === t);
        const cadres = groupe.filter((p) => p.cadre).length;
        lignes.push({ cle: nommer(t), cadres, autres: groupe.length - cadres });
      }
    }
    if (f.graphique === "pyramide") r.pyramide = { titre: "Pyramide des âges, cadres et non-cadres", gauche: "Cadres", droite: "Non-cadres", lignes: lignes.map((l) => ({ cle: l.cle, gauche: l.cadres, droite: l.autres })) };
    else r.repartitions = [{ titre: "Effectif par tranche d'âge", unite: "", source: { tableau: 0, colonne: 3 }, donnees: lignes.map((l) => ({ cle: l.cle, valeur: l.cadres + l.autres })) }];
    r.tableaux = [
      {
        titre: "Effectif par tranche d'âge",
        colonnes: [{ libelle: "Tranche d'âge", format: "texte" }, { libelle: "Cadres", format: "entier" }, { libelle: "Non-cadres", format: "entier" }, { libelle: "Effectif", format: "entier", calcul: { type: "somme" } }, { libelle: "Part (%)", format: "pourcent", calcul: { type: "part", de: 3 } }],
        lignes: lignes.map((l) => [l.cle, l.cadres, l.autres, l.cadres + l.autres, pct(l.cadres + l.autres, ages.length)]),
      },
    ];
    if (connus.length < total) r.notes.push(`${pluriel(total - connus.length, "salarié")} sans date de naissance : non compté dans les tranches.`);
  }

  if (f.indicateur === "services") {
    const donnees = [...Map.groupBy(presents, (p) => p.service)].map(([s, v]) => ({ cle: libelle("service", s), valeur: v.length })).sort((a, b) => b.valeur - a.valeur || a.cle.localeCompare(b.cle, "fr"));
    r.chiffres = [
      tuileEffectif,
      { libelle: "Services représentés", valeur: nombre(donnees.length) },
      { libelle: "Service le plus important", valeur: donnees[0]?.cle ?? "—", detail: donnees[0] ? `${pluriel(donnees[0].valeur, "salarié")}, ${nombre(pct(donnees[0].valeur, total), 1)} %` : undefined },
    ];
    r.repartitions = [{ titre: "Effectif par service", unite: "", source: { tableau: 0, colonne: 1 }, donnees }];
    r.tableaux = [tableauEffectif("Effectif par service", "Service", donnees, total)];
  }

  if (f.indicateur === "anciennete") {
    const m = ancienneteMoyenne(presents, f.au);
    const mAvant = ancienneteMoyenne(avant, f.du);
    const valeurs = presents.map((p) => ancienneteAu(p, f.au));
    r.chiffres = [
      { libelle: "Ancienneté moyenne", valeur: m === null ? "—" : `${nombre(m, 1)} ans`, detail: m === null || mAvant === null ? undefined : `${signe(arrondir(m - mAvant), 1)} an ${depuis}` },
      { libelle: "Moins de 1 an", valeur: nombre(valeurs.filter((v) => v < 1).length) },
      { libelle: "10 ans et plus", valeur: nombre(valeurs.filter((v) => v >= 10).length) },
      tuileEffectif,
    ];
    if (enCourbe) {
      const points = evolution();
      const v = points.map((x) => ancienneteMoyenne(x.presents, x.date));
      r.courbe = { titre: "Évolution de l'ancienneté moyenne", unite: " ans", empile: false, dates: points.map((x) => x.date), series: [{ nom: "Ancienneté moyenne", valeurs: v }] };
      r.tableaux = [
        {
          titre: r.courbe.titre,
          colonnes: [{ libelle: "Date", format: "texte" }, { libelle: "Ancienneté moyenne (ans)", format: "decimal" }, { libelle: "Effectif", format: "entier" }],
          lignes: points.map((x, i) => [formaterDate(x.date), v[i], x.presents.length]),
        },
      ];
    } else {
      for (const [axe, titre, entete] of [["service", "Ancienneté moyenne par service", "Service"], ["categorie", "Ancienneté moyenne par classification", "Classification"]] as const) {
        const groupes = [...Map.groupBy(presents, (p) => p[axe])]
          .map(([k, v]) => ({ cle: libelle(axe, k), valeur: ancienneteMoyenne(v, f.au)!, n: v.length }))
          .sort((a, b) => b.valeur - a.valeur || a.cle.localeCompare(b.cle, "fr"));
        r.repartitions.push({ titre, unite: " ans", source: { tableau: r.tableaux.length, colonne: 1 }, donnees: groupes });
        r.tableaux.push({
          titre,
          colonnes: [{ libelle: entete, format: "texte" }, { libelle: "Ancienneté moyenne (ans)", format: "decimal" }, { libelle: "Effectif", format: "entier" }],
          lignes: groupes.map((g) => [g.cle, g.valeur, g.n]),
        });
      }
    }
  }

  if (f.indicateur === "precaires") {
    const precaires = presents.filter((p) => PRECAIRES.includes(p.contrat));
    const taux = tauxPrecaires(presents);
    const tauxAvant = tauxPrecaires(avant);
    const types = PRECAIRES.map((c) => ({ cle: c, valeur: precaires.filter((p) => p.contrat === c).length }));
    r.chiffres = [
      { libelle: "Taux de précaires", valeur: taux === null ? "—" : `${nombre(taux, 1)} %`, detail: taux === null || tauxAvant === null ? undefined : `${signe(arrondir(taux - tauxAvant), 1)} point ${depuis}` },
      { libelle: "Contrats précaires", valeur: nombre(precaires.length), detail: types.map((t) => `${t.cle} ${t.valeur}`).join(" · ") },
      tuileEffectif,
    ];
    r.notes.push("Taux de précaires : CDD, stages et alternances rapportés à l'effectif total, freelances compris.");
    if (enCourbe) {
      const points = evolution();
      const v = points.map((x) => tauxPrecaires(x.presents));
      r.courbe = { titre: "Évolution du taux de précaires", unite: " %", empile: false, dates: points.map((x) => x.date), series: [{ nom: "Taux de précaires", valeurs: v }] };
      r.tableaux = [
        {
          titre: r.courbe.titre,
          colonnes: [{ libelle: "Date", format: "texte" }, { libelle: "Taux de précaires (%)", format: "pourcent", calcul: { type: "taux", de: 2, sur: 3 } }, { libelle: "Contrats précaires", format: "entier" }, { libelle: "Effectif", format: "entier" }],
          lignes: points.map((x, i) => [formaterDate(x.date), v[i], x.presents.filter((p) => PRECAIRES.includes(p.contrat)).length, x.presents.length]),
        },
      ];
    } else {
      const services = [...Map.groupBy(presents, (p) => p.service)]
        .map(([s, v]) => ({ cle: libelle("service", s), valeur: tauxPrecaires(v)!, precaires: v.filter((p) => PRECAIRES.includes(p.contrat)).length, n: v.length }))
        .sort((a, b) => b.valeur - a.valeur || a.cle.localeCompare(b.cle, "fr"));
      const parType = [...types.filter((t) => t.valeur > 0), { cle: "Autres contrats", valeur: total - precaires.length }];
      if (f.graphique === "donut") r.repartitions = [{ titre: "Part des contrats précaires dans l'effectif", unite: "", source: { tableau: 0, colonne: 1 }, donnees: parType }];
      else r.repartitions = [{ titre: "Taux de précaires par service", unite: " %", source: { tableau: 1, colonne: 3 }, donnees: services }];
      r.tableaux = [
        tableauEffectif("Contrats précaires dans l'effectif", "Type de contrat", parType, total),
        {
          titre: "Taux de précaires par service",
          colonnes: [{ libelle: "Service", format: "texte" }, { libelle: "Contrats précaires", format: "entier" }, { libelle: "Effectif", format: "entier" }, { libelle: "Taux de précaires (%)", format: "pourcent", calcul: { type: "taux", de: 1, sur: 2 } }],
          lignes: services.map((s) => [s.cle, s.precaires, s.n, s.valeur]),
        },
      ];
    }
  }

  if (f.indicateur === "sorties") {
    const sorties = sortiesEntre(salaries, f, aujourdhui);
    const n = sorties.length;
    const contrats = [...new Set(sorties.map((s) => s.contrat))].sort((a, b) => ordreContrat(a) - ordreContrat(b));
    const compter = (c: string, date = f.au) => sorties.filter((s) => s.contrat === c && s.date <= date).length;
    const cdi = compter("CDI");
    r.vide = n ? null : "Aucune sortie pour ces filtres sur cette période";
    r.chiffres = [
      { libelle: "Nombre de sorties", valeur: nombre(n), detail: `du ${formaterDate(f.du)} au ${formaterDate(f.au)}` },
      { libelle: "Sorties de CDI", valeur: nombre(cdi), detail: `${nombre(pct(cdi, n), 1)} % des sorties` },
      { libelle: "Autres contrats", valeur: nombre(n - cdi), detail: `${nombre(pct(n - cdi, n), 1)} % des sorties` },
      tuileEffectif,
    ];
    r.notes.push("Sorties effectives, fins de CDD, d'alternance et de stage comprises. Un contrat suivi d'un autre dès le lendemain n'est pas une sortie. Les dossiers supprimés 3 ans après le départ ne sont plus comptés.");
    if (enCourbe) {
      const dates = datesCourbe(f.du, f.au);
      r.courbe = { titre: "Sorties cumulées par type de contrat", unite: "", empile: true, dates, series: contrats.map((c) => ({ nom: c, valeurs: dates.map((d) => compter(c, d)) })) };
      r.tableaux = [
        {
          titre: r.courbe.titre,
          colonnes: [{ libelle: "Date", format: "texte" }, ...contrats.map((c) => ({ libelle: c, format: "entier" as const })), { libelle: "Total des sorties", format: "entier", calcul: { type: "somme" } }],
          lignes: dates.map((d) => [formaterDate(d), ...contrats.map((c) => compter(c, d)), sorties.filter((s) => s.date <= d).length]),
        },
      ];
    } else {
      const titre = "Sorties par type de contrat";
      r.repartitions = [{ titre, unite: "", source: { tableau: 0, colonne: 1 }, donnees: contrats.map((c) => ({ cle: c, valeur: compter(c) })), compte: "sortie" }];
      r.tableaux = [tableauEffectif(titre, "Type de contrat", r.repartitions[0].donnees, n, "Sorties")];
    }
  }
  return r;
}

/** Chiffre de chaque indicateur d'effectif coché, pour les thèmes : le même que dans l'analyse, avec les mêmes filtres. */
export function chiffresEffectifs(salaries: readonly Salarie[], f: Filtres, choix: ChoixFiltres, aujourdhui: string, coches: readonly string[]): Chiffre[] {
  return (Object.entries(THEMES.effectifs.kpis) as [Indicateur, string][])
    .filter(([cle]) => coches.includes(cle))
    .map(([indicateur, libelle]) => {
      const { chiffres } = calculer(salaries, { ...f, indicateur, graphique: graphiquesDe(indicateur)[0] }, choix, aujourdhui);
      return chiffres.find((c) => c.libelle === libelle) ?? { libelle, valeur: "—" };
    });
}

const tableauEffectif = (titre: string, entete: string, donnees: { cle: string; valeur: number }[], total: number, compte = "Effectif"): Tableau => ({
  titre,
  colonnes: [{ libelle: entete, format: "texte" }, { libelle: compte, format: "entier" }, { libelle: "Part (%)", format: "pourcent", calcul: { type: "part", de: 1 } }],
  total: true,
  lignes: [...donnees.map((d) => [d.cle, d.valeur, pct(d.valeur, total)]), ["Total", total, total ? 100 : 0]],
});

/** Valeur d'une cellule telle qu'affichée à l'écran et dans le PDF. */
export const afficherCellule = (v: string | number | null, format: FormatColonne) =>
  v === null ? "—" : typeof v === "string" ? v : format === "texte" ? String(v) : format === "mesure" ? v.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) : nombre(v, format === "entier" ? 0 : 1);
