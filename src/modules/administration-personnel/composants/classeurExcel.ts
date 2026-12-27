/** Fichiers Excel de l'import et de l'export en masse, générés dans le navigateur : même tableau tracé, en-tête sur fond vert. */
import type { ChampImport } from "../donnees/configImportMasse";
import { ajouterGraphiques, type GraphiqueFeuille, type GraphiquePlace } from "./graphiqueExcel";

/** `formule` : sans « = » ; `valeur` : son résultat au moment de l'export. */
export type ValeurCellule = string | number | null | { formule: string; valeur: number };
export type ColonneClasseur = {
  entete: string;
  largeur: number;
  /** `texte` : zéro initial conservé ; `date` : valeur AAAA-MM-JJ écrite comme une vraie date Excel. */
  format?: "texte" | "date" | "nombre" | "montant";
  /** Colonne de calcul, cachée à l'ouverture. */
  masquee?: boolean;
};
export type Feuille = {
  nom: string;
  colonnes: ColonneClasseur[];
  lignes: ValeurCellule[][];
  /** Lignes vides tracées sous les données, à remplir. */
  vides?: number;
  /** Lignes de texte libre au-dessus du tableau. */
  intro?: string[];
  filtre?: boolean;
  /** Graphique Excel natif, à droite du tableau et lié à ses cellules. */
  graphique?: GraphiqueFeuille;
};

const VERT = "FF166534";
const TRAIT = { style: "thin", color: { argb: "FF94A3B8" } } as const;
const BORDURES = { top: TRAIT, left: TRAIT, bottom: TRAIT, right: TRAIT };
const FORMATS = { texte: "@", date: "dd/mm/yyyy", nombre: "0.00", montant: "#,##0.00" } as const;

/** Format Excel d'un champ de la configuration, d'après son contrôle. */
export function formatDe(c: ChampImport): ColonneClasseur["format"] {
  if (c.required) return undefined;
  const type = c.controle.type;
  return type === "dossier" ? "texte" : type === "date" || type === "nombre" || type === "montant" ? type : undefined;
}

/** Colonnes d'un champ dans le fichier exporté : la sienne, ou celles de sa propriété `export`. */
export const colonnesExport = (c: ChampImport): { label: string; format: ColonneClasseur["format"] }[] =>
  !c.required && c.export ? [...c.export] : [{ label: c.label, format: formatDe(c) }];

/** Construit le classeur et le fait télécharger. */
export async function telechargerClasseur(nomFichier: string, feuilles: Feuille[]) {
  const ExcelJS = (await import("exceljs")).default;
  const classeur = new ExcelJS.Workbook();
  const graphiques: GraphiquePlace[] = [];
  for (const f of feuilles) {
    const intro = f.intro ?? [];
    const feuille = classeur.addWorksheet(f.nom, { views: [{ state: "frozen", ySplit: intro.length + 1, showGridLines: intro.length === 0 }] });
    intro.forEach((texte, i) => {
      feuille.getCell(i + 1, 1).value = texte;
      if (i === 0) feuille.getCell(1, 1).font = { bold: true, size: 12 };
    });
    const debut = intro.length + 1;
    f.colonnes.forEach((c, i) => {
      feuille.getColumn(i + 1).width = c.largeur;
      if (c.masquee) feuille.getColumn(i + 1).hidden = true;
      const cellule = feuille.getCell(debut, i + 1);
      cellule.value = c.entete;
      cellule.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cellule.fill = { type: "pattern", pattern: "solid", fgColor: { argb: VERT } };
      cellule.alignment = { vertical: "middle" };
      cellule.border = BORDURES;
    });
    feuille.getRow(debut).height = 22;
    const total = f.lignes.length + (f.vides ?? 0);
    for (let l = 0; l < total; l++) {
      f.colonnes.forEach((c, i) => {
        const cellule = feuille.getCell(debut + 1 + l, i + 1);
        const v = f.lignes[l]?.[i] ?? null;
        if (v !== null && typeof v === "object") cellule.value = { formula: v.formule, result: v.valeur };
        else if (v !== null) cellule.value = c.format === "date" ? new Date(`${v}T00:00:00Z`) : v;
        if (c.format) cellule.numFmt = FORMATS[c.format];
        cellule.border = BORDURES;
      });
    }
    if (f.graphique) {
      const valeurs = f.lignes.map((l) => l.map((v) => (v !== null && typeof v === "object" ? v.valeur : v)));
      graphiques.push({ graphique: f.graphique, feuille: feuille.id, nom: f.nom, debut, entetes: f.colonnes.map((c) => c.entete), valeurs });
    }
    if (f.filtre && f.lignes.length) {
      feuille.autoFilter = { from: { row: debut, column: 1 }, to: { row: debut + f.lignes.length, column: f.colonnes.length } };
    }
  }
  const verifierGraphiques = graphiques.length ? ajouterGraphiques(classeur.xlsx, graphiques) : null;
  const octets = await classeur.xlsx.writeBuffer();
  verifierGraphiques?.();
  const url = URL.createObjectURL(new Blob([octets], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nomFichier;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
