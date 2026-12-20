import "server-only";

export type Fichier = { ok: true; nom: string; type: string; base64: string } | { ok: false; erreur: string };
type Cellule = string | number | null | undefined;

/** Tableau → fichier CSV (séparateur « ; », BOM UTF-8) ou Excel, formules neutralisées (injection CSV). */
export async function fichierTableau(nom: string, feuilleNom: string, entetes: string[], lignes: Cellule[][], format: "csv" | "xlsx"): Promise<Fichier> {
  const jour = new Date().toISOString().slice(0, 10);
  if (format === "csv") {
    const cellule = (v: Cellule) => {
      const t = String(v ?? "");
      const sur = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
      return /[;"\n]/.test(sur) ? `"${sur.replace(/"/g, '""')}"` : sur;
    };
    const csv = "﻿" + [entetes, ...lignes].map((l) => l.map(cellule).join(";")).join("\r\n");
    return { ok: true, nom: `${nom}-${jour}.csv`, type: "text/csv;charset=utf-8", base64: Buffer.from(csv, "utf8").toString("base64") };
  }
  const ExcelJS = (await import("exceljs")).default;
  const classeur = new ExcelJS.Workbook();
  const feuille = classeur.addWorksheet(feuilleNom.slice(0, 31));
  feuille.addRow(entetes).font = { bold: true };
  for (const l of lignes) feuille.addRow(l.map((v) => (typeof v === "string" && /^[=+\-@]/.test(v) ? `'${v}` : (v ?? ""))));
  feuille.columns.forEach((col, i) => (col.width = Math.min(50, Math.max(12, (entetes[i] ?? "").length + 2))));
  feuille.views = [{ state: "frozen", ySplit: 1 }];
  const tampon = Buffer.from(await classeur.xlsx.writeBuffer());
  return { ok: true, nom: `${nom}-${jour}.xlsx`, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", base64: tampon.toString("base64") };
}
