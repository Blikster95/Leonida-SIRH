/**
 * Mise en page commune des PDF GTA (navigateur uniquement, chargé à la demande au clic) :
 * bandeau « Leonida People Platform », titre, ligne « Édité le … par … », pied de page numéroté.
 * jsPDF et jspdf-autotable sont importés dynamiquement : ils ne pèsent pas sur le chargement des pages.
 */
import type { jsPDF } from "jspdf";
import type { UserOptions } from "jspdf-autotable";

export const MARGE = 14;
const BLEU: [number, number, number] = [59, 92, 205]; // #3b5ccd, couleur de la charte
const VIOLET: [number, number, number] = [102, 71, 193]; // #6647c1
const ENCRE: [number, number, number] = [12, 17, 39]; // #0c1127
const GRIS: [number, number, number] = [83, 91, 130]; // #535b82
const FILET: [number, number, number] = [211, 218, 240]; // #d3daf0

/**
 * Les polices standard de jsPDF (Helvetica, encodage WinAnsi) ignorent certains caractères Unicode :
 * espaces fines insécables des nombres français, apostrophe typographique, flèches, tirets longs…
 */
export const txt = (s: string) =>
  s
    .replace(/[   ]/g, " ")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/→/g, "->");

export type DocumentGta = {
  doc: jsPDF;
  /** Tableau jspdf-autotable ; renvoie l'ordonnée sous le tableau. */
  tableau: (options: UserOptions) => number;
  /** Titre de section ; renvoie l'ordonnée sous le titre (saut de page si nécessaire). */
  section: (titre: string, y: number) => number;
  largeur: number;
  hauteur: number;
  /** Première ordonnée libre sous l'en-tête. */
  y: number;
  /** Pieds de page sur toutes les pages, puis téléchargement. */
  enregistrer: (nomFichier: string) => void;
};

const EDITION = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export async function creerDocument({
  titre,
  sousTitre,
  auteur,
  orientation = "portrait",
}: {
  titre: string;
  sousTitre: string;
  auteur: string;
  orientation?: "portrait" | "landscape";
}): Promise<DocumentGta> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation, unit: "mm", format: "a4" });
  const largeur = doc.internal.pageSize.getWidth();
  const hauteur = doc.internal.pageSize.getHeight();
  doc.setProperties({ title: txt(titre), author: txt(auteur), creator: "Leonida People Platform" });

  // Bandeau : deux aplats pour évoquer le dégradé de la charte sans image.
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
  doc.text("GTA - Gestion des temps et des activités", largeur - MARGE, 10.3, { align: "right" });

  doc.setTextColor(...ENCRE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(txt(titre), MARGE, 28);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...GRIS);
  doc.text(txt(sousTitre), MARGE, 34);
  doc.text(txt(`Édité le ${EDITION.format(new Date())} par ${auteur}`), MARGE, 39.5);
  doc.setDrawColor(...FILET);
  doc.setLineWidth(0.3);
  doc.line(MARGE, 43, largeur - MARGE, 43);

  const tableau = (options: UserOptions) => {
    autoTable(doc, {
      theme: "grid",
      margin: { left: MARGE, right: MARGE, top: 20, bottom: 16 },
      styles: { font: "helvetica", fontSize: 8.5, cellPadding: 1.8, textColor: ENCRE, lineColor: FILET, lineWidth: 0.2 },
      headStyles: { fillColor: BLEU, textColor: 255, fontStyle: "bold", valign: "middle" },
      footStyles: { fillColor: [233, 237, 251], textColor: ENCRE, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 247, 255] },
      showHead: "everyPage",
      ...options,
    });
    return ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 50) + 8;
  };

  const section = (libelle: string, y: number) => {
    if (y > hauteur - 40) {
      doc.addPage();
      y = 22;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(...ENCRE);
    doc.text(txt(libelle), MARGE, y);
    return y + 3;
  };

  const enregistrer = (nomFichier: string) => {
    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setDrawColor(...FILET);
      doc.line(MARGE, hauteur - 11, largeur - MARGE, hauteur - 11);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...GRIS);
      doc.text("Leonida People Platform - document généré automatiquement, à usage interne", MARGE, hauteur - 6.5);
      doc.text(`Page ${p} / ${pages}`, largeur - MARGE, hauteur - 6.5, { align: "right" });
    }
    doc.save(nomFichier);
  };

  return { doc, tableau, section, largeur, hauteur, y: 52, enregistrer };
}
