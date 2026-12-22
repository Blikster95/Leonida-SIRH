/** Fichiers Excel de l'import et de l'export en masse, générés dans le navigateur : même tableau tracé, en-tête sur fond vert. */
import type { ChampImport } from "../donnees/configImportMasse";

export type ValeurCellule = string | number | null;
export type ColonneClasseur = {
  entete: string;
  largeur: number;
  /** `texte` : zéro initial conservé ; `date` : valeur AAAA-MM-JJ écrite comme une vraie date Excel. */
  format?: "texte" | "date" | "nombre" | "montant";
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

/** Construit le classeur et le fait télécharger. */
export async function telechargerClasseur(nomFichier: string, feuilles: Feuille[]) {
  const ExcelJS = (await import("exceljs")).default;
  const classeur = new ExcelJS.Workbook();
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
        if (v !== null) cellule.value = c.format === "date" ? new Date(`${v}T00:00:00Z`) : v;
        if (c.format) cellule.numFmt = FORMATS[c.format];
        cellule.border = BORDURES;
      });
    }
    if (f.filtre && f.lignes.length) {
      feuille.autoFilter = { from: { row: debut, column: 1 }, to: { row: debut + f.lignes.length, column: f.colonnes.length } };
    }
  }
  const octets = await classeur.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([octets], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nomFichier;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
