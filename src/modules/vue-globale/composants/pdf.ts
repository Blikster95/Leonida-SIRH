/** PDF du tableau de bord et du récapitulatif mensuel (navigateur uniquement) : jsPDF et jspdf-autotable sont importés au clic. */
import type { UserOptions } from "jspdf-autotable";
import type { Rapport } from "../donnees/actionsExports";
import { afficherCellule } from "../donnees/calculs";
import type { ImageGraphique } from "./imageGraphique";

const MARGE = 14;
const BLEU: [number, number, number] = [59, 92, 205];
const VIOLET: [number, number, number] = [102, 71, 193];
const ENCRE: [number, number, number] = [12, 17, 39];
const GRIS: [number, number, number] = [83, 91, 130];
const FILET: [number, number, number] = [211, 218, 240];

/** Polices standard de jsPDF : alphabet Windows-1252 seulement ; les espaces insécables des nombres deviennent des espaces simples. */
const txt = (s: string) =>
  s
    .normalize("NFC")
    .replace(/[\u00a0\u2000-\u200a\u202f\t]/g, " ")
    .replace(/[‘’]/g, "'")
    .replace(/[‐‑–—−]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\n\u0020-\u007e\u00a1-\u00ffŒœŠšŽžŸ€•™]/gu, "?");

/** Construit le document ; séparé du téléchargement. */
export async function construirePdf(r: Rapport, graphiques: ImageGraphique[]) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: r.miseEnPage?.paysage ? "landscape" : "portrait" });
  const largeur = doc.internal.pageSize.getWidth();
  const hauteur = doc.internal.pageSize.getHeight();
  doc.setProperties({ title: txt(r.titre), author: txt(r.auteur), creator: "Leonida People Platform" });

  doc.setFillColor(...BLEU);
  doc.rect(0, 0, largeur, 16, "F");
  doc.setFillColor(...VIOLET);
  doc.rect(largeur * 0.62, 0, largeur * 0.38, 16, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Leonida People Platform", MARGE, 10.3);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(txt(r.miseEnPage?.rubrique ?? "Tableau de bord RH"), largeur - MARGE, 10.3, { align: "right" });

  doc.setTextColor(...ENCRE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  const titre: string[] = doc.splitTextToSize(txt(r.titre), largeur - 2 * MARGE);
  doc.text(titre, MARGE, 27);
  let y = 27 + (titre.length - 1) * 6.5 + 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...GRIS);
  doc.text(txt(`Exporté le ${r.date} par ${r.auteur}`), MARGE, y);
  y += 5;

  const tableau = (options: UserOptions) => {
    autoTable(doc, {
      theme: "grid",
      rowPageBreak: "avoid",
      startY: y,
      margin: { left: MARGE, right: MARGE, top: 20, bottom: 18 },
      styles: { font: "helvetica", fontSize: r.miseEnPage?.paysage ? 8 : 9, cellPadding: r.miseEnPage?.paysage ? 1.5 : 2, textColor: ENCRE, lineColor: FILET, lineWidth: 0.2 },
      headStyles: { fillColor: BLEU, textColor: 255, fontStyle: "bold" },
      ...options,
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y) + 10;
  };
  const section = (t: string) => {
    if (y > hauteur - 50) {
      doc.addPage();
      y = 22;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...ENCRE);
    doc.text(txt(t), MARGE, y);
    y += 3;
  };

  tableau({ head: [["Filtres actifs", ""]], body: r.filtres.map(([a, b]) => [txt(a), txt(b)]), columnStyles: { 0: { cellWidth: 50, fontStyle: "bold", fillColor: [245, 247, 255] } } });
  section("Chiffres clés");
  tableau({ body: r.chiffres.map((c) => [txt(c.libelle), txt(c.valeur), txt(c.detail ?? "")]), columnStyles: { 0: { cellWidth: 50, fontStyle: "bold" }, 1: { cellWidth: 40 } } });
  // Graphiques de l'écran, au-dessus des données : toute la largeur, réduits s'ils dépassent 120 mm de haut, jamais coupés par un saut de page.
  for (const g of graphiques) {
    const l = Math.min(largeur - 2 * MARGE, (120 * g.largeur) / g.hauteur);
    const h = (l * g.hauteur) / g.largeur;
    if (y - 4 + h > hauteur - 18) {
      doc.addPage();
      y = 22;
    }
    doc.addImage(g.png, "PNG", (largeur - l) / 2, y - 4, l, h, undefined, "FAST");
    y += h + 4;
  }
  for (const t of r.tableaux) {
    section(t.titre);
    tableau({
      head: [t.colonnes.map((c) => ({ content: txt(c.libelle), styles: { halign: c.format === "texte" ? "left" : "right" } }))],
      body: t.lignes.map((l) => l.map((v, i) => txt(afficherCellule(v, t.colonnes[i].format)))),
      columnStyles: Object.fromEntries(t.colonnes.flatMap((c, i) => (c.format === "texte" ? [] : [[i, { halign: "right" as const }]]))),
    });
  }
  if (r.notes.length) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRIS);
    const notes: string[] = doc.splitTextToSize(txt(r.notes.join("\n")), largeur - 2 * MARGE);
    // Jamais par-dessus la fin d'un long tableau.
    if (y - 4 + notes.length * 3.5 > hauteur - 15) {
      doc.addPage();
      y = 26;
    }
    doc.text(notes, MARGE, y - 4);
  }

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...FILET);
    doc.line(MARGE, hauteur - 12, largeur - MARGE, hauteur - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRIS);
    doc.text(txt(r.miseEnPage?.pied ?? "Leonida - données RH agrégées, usage interne"), MARGE, hauteur - 7.5);
    doc.text(`Page ${p} / ${pages}`, largeur - MARGE, hauteur - 7.5, { align: "right" });
  }
  return doc;
}
