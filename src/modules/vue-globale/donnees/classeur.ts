/** Feuilles Excel du tableau de bord : tableaux de l'écran, avec formules, et graphique natif lié à leurs cellules. */
import type { ClasseurPret } from "@/workflows/briques-adp";
import type { Rapport } from "./actionsExports";
import { CONTRATS, type FormatColonne, type Resultat, type Tableau } from "./calculs";
import type { Graphique } from "./filtres";

type Feuille = Extract<ClasseurPret, { ok: true }>["feuilles"][number];
type GraphiqueExcel = NonNullable<Feuille["graphique"]>;

/** Couleurs du thème clair de `composants/graphiques.css` (RRVVBB) ; gris pour les parts au-delà de la cinquième. */
const SERIES = ["257DE0", "F47230", "00B894", "C93FB5", "B98900"];
const GRIS = ["7B84AB", "535B82", "9AA2C2", "6B7396", "B0B7D1"];
/** Un type de contrat garde sa couleur, comme à l'écran. */
const couleur = (nom: string, rang: number) => (nom.startsWith("Autres") ? GRIS[0] : (SERIES[CONTRATS.includes(nom) ? CONTRATS.indexOf(nom) : rang] ?? GRIS[(rang - SERIES.length) % GRIS.length]));

const FORMATS: Record<FormatColonne, "nombre" | undefined> = { texte: undefined, entier: undefined, decimal: "nombre", pourcent: "nombre", mesure: "nombre" };
const VALEURS: Record<FormatColonne, string> = { texte: "General", entier: "0", decimal: "0.0", pourcent: "0.0", mesure: "0.00" };
const lettre = (colonne: number) => String.fromCharCode(65 + colonne);
const lignesDonnees = (t: Tableau) => t.lignes.length - (t.total ? 1 : 0);

/** Graphique de l'écran correspondant au tableau `i`, s'il y en a un. */
function graphiqueDe(r: Resultat, i: number, type: Graphique): GraphiqueExcel | undefined {
  const t = r.tableaux[i];
  const lignes = lignesDonnees(t);
  if (r.pyramide && i === 0)
    return {
      type: "pyramide",
      titre: r.pyramide.titre,
      lignes,
      // La colonne masquée ajoutée en fin de tableau porte les cadres en négatif.
      series: [{ colonne: t.colonnes.length, entete: 1, couleur: SERIES[0] }, { colonne: 2, couleur: SERIES[1] }],
    };
  if (r.courbe && i === 0)
    return {
      type: r.courbe.empile ? "aires" : "courbe",
      titre: r.courbe.titre,
      lignes,
      series: r.courbe.series.map((s, k) => ({ colonne: k + 1, couleur: couleur(s.nom, k) })),
      format: VALEURS[t.colonnes[1].format],
    };
  const p = r.repartitions.find((x) => x.source.tableau === i);
  if (!p) return undefined;
  return {
    type: type === "donut" ? "anneau" : "barres",
    titre: p.titre,
    lignes,
    series: [{ colonne: p.source.colonne, couleur: SERIES[0] }],
    couleurs: p.donnees.map((d, k) => couleur(d.cle, k)),
    format: VALEURS[t.colonnes[p.source.colonne].format],
  };
}

/** Lignes du tableau : totaux, parts et taux en formules, pour suivre une valeur modifiée. `premiere` : première ligne de données. */
function lignesExcel(t: Tableau, premiere: number, pyramide: boolean): Feuille["lignes"] {
  const n = lignesDonnees(t);
  const derniere = premiere + n - 1;
  return t.lignes.map((ligne, l) => {
    const ici = premiere + l;
    const cellules: Feuille["lignes"][number] = ligne.map((valeur, c) => {
      const calcul = t.colonnes[c].calcul;
      if (typeof valeur !== "number") return valeur;
      const somme = (k: number) => `SUM(${lettre(k)}$${premiere}:${lettre(k)}$${derniere})`;
      if (l >= n) return { formule: calcul?.type === "part" ? `IF(${somme(calcul.de)}=0,0,100)` : somme(c), valeur };
      if (!calcul) return valeur;
      if (calcul.type === "somme") return { formule: `SUM(${lettre(1)}${ici}:${lettre(c - 1)}${ici})`, valeur };
      const [haut, bas] = calcul.type === "part" ? [`${lettre(calcul.de)}${ici}`, somme(calcul.de)] : [`${lettre(calcul.de)}${ici}`, `${lettre(calcul.sur)}${ici}`];
      return { formule: `IF(${bas}=0,0,ROUND(${haut}/${bas}*100,1))`, valeur };
    });
    return pyramide ? [...cellules, { formule: `-B${ici}`, valeur: -Number(ligne[1]) }] : cellules;
  });
}

/** Une feuille par tableau, celles qui portent un graphique en tête, puis les chiffres clés. */
export function feuillesExcel(x: Rapport, r: Resultat, type: Graphique): Feuille[] {
  const intro = [x.titre, ...x.filtres.map(([a, b]) => `${a} : ${b}`), `Exporté le ${x.date} par ${x.auteur}`, ...x.notes, ""];
  // En-tête du tableau juste sous le texte libre, données ensuite.
  const premiere = intro.length + 2;
  const tableaux = r.tableaux
    .map((t, i) => ({ t, graphique: graphiqueDe(r, i, type) }))
    .sort((a, b) => Number(!a.graphique) - Number(!b.graphique));
  return [
    ...tableaux.map(({ t, graphique }, i) => {
      const pyramide = graphique?.type === "pyramide";
      const premiereColonne = Math.max(14, ...[t.colonnes[0].libelle, ...t.lignes.map((l) => String(l[0]))].map((v) => v.length + 4));
      return {
        nom: tableaux.length > 1 ? `Données ${i + 1}` : "Données",
        intro,
        colonnes: [
          ...t.colonnes.map((c, k) => ({ entete: c.libelle, largeur: k === 0 ? premiereColonne : Math.max(12, c.libelle.length + 3), format: FORMATS[c.format] })),
          ...(pyramide ? [{ entete: "Cadres (graphique)", largeur: 12, masquee: true }] : []),
        ],
        lignes: lignesExcel(t, premiere, pyramide),
        graphique,
      };
    }),
    {
      nom: "Chiffres clés",
      intro: [...intro.slice(0, -1), "Valeurs à la date de l'export : elles ne suivent pas les modifications des tableaux.", ""],
      colonnes: [{ entete: "Indicateur", largeur: 36 }, { entete: "Valeur", largeur: 24 }, { entete: "Détail", largeur: 48 }],
      lignes: x.chiffres.map((c) => [c.libelle, c.valeur, c.detail ?? null]),
    },
  ];
}
