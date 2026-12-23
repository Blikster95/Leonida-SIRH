import "server-only";
import type { UserOptions } from "jspdf-autotable";
import { nomPropre, service } from "@/core/auth/identite";
import type { Bulletin } from "./bulletins";
import { formaterDate, resumeContrat, sectionsBulletin } from "./presentation";
import { bornesMois, cleMois, formaterEuros, libelleMois, MENTION_PEDAGOGIQUE, type Entreprise } from "./types";

const MARGE = 14;
type Couleur = [number, number, number];
const BLEU: Couleur = [59, 92, 205]; // #3b5ccd, couleurs de la charte
const DEGRADE: Couleur[] = [BLEU, [102, 71, 193], [218, 78, 198], [254, 107, 143], [255, 189, 98]];
const ENCRE: Couleur = [12, 17, 39]; // #0c1127
const GRIS: Couleur = [83, 91, 130]; // #535b82
const FILET: Couleur = [211, 218, 240]; // #d3daf0
const CLAIR: Couleur = [233, 237, 251]; // #e9edfb

/** Polices standard de jsPDF : alphabet Windows-1252 seulement, tout autre caractère est remplacé (même règle que les autres PDF). */
const txt = (s: string) =>
  s
    .normalize("NFC")
    .replace(/[\u00a0\u2000-\u200a\u202f\t]/g, " ")
    .replace(/[\u200b-\u200f\u2060\ufe0f\ufeff]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐‑–—−]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\n\u0020-\u007e\u00a1-\u00ffŒœŠšŽžŸ€•™]/gu, "?");

export const nomFichier = (b: Bulletin) =>
  `bulletin-${cleMois(b)}-${b.nom}-${b.prenom}`
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase() + ".pdf";

/** PDF d'un bulletin, construit sur le serveur à partir des montants enregistrés (aucun recalcul). */
export async function construirePdf(b: Bulletin, entreprise: Entreprise | null): Promise<ArrayBuffer> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const largeur = doc.internal.pageSize.getWidth();
  const hauteur = doc.internal.pageSize.getHeight();
  const droite = largeur - MARGE;
  const raison = entreprise?.raisonSociale ?? "Leonida";
  const salarie = `${b.prenom} ${nomPropre(b.nom)}`;
  const mois = libelleMois(b);
  doc.setProperties({ title: txt(`Bulletin de paie - ${mois} - ${salarie}`), author: txt(raison), subject: txt(MENTION_PEDAGOGIQUE), creator: "Leonida People Platform" });

  const ecrire = (s: string, x: number, y: number, { taille = 9, gras = false, couleur = ENCRE, aDroite = false } = {}) => {
    doc.setFont("helvetica", gras ? "bold" : "normal");
    doc.setFontSize(taille);
    doc.setTextColor(...couleur);
    doc.text(txt(s), x, y, { align: aDroite ? "right" : "left" });
  };

  // En-tête : bandeau nuit et filet aux couleurs du dégradé.
  doc.setFillColor(...ENCRE);
  doc.rect(0, 0, largeur, 18, "F");
  DEGRADE.forEach((c, i) => {
    doc.setFillColor(...c);
    doc.rect((largeur / DEGRADE.length) * i, 18, largeur / DEGRADE.length + 0.1, 1.4, "F");
  });
  ecrire(raison, MARGE, 11.5, { taille: 14, gras: true, couleur: [255, 255, 255] });
  ecrire(`Bulletin de paie - ${mois}`, droite, 11.5, { taille: 11, couleur: [255, 255, 255], aDroite: true });

  // Mention obligatoire, en tête de document et reprise au pied de chaque page.
  doc.setFillColor(255, 244, 224);
  doc.setDrawColor(255, 189, 98);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGE, 24, largeur - 2 * MARGE, 8, 1.5, 1.5, "FD");
  ecrire(MENTION_PEDAGOGIQUE, MARGE + 3, 29.2, { taille: 9, gras: true, couleur: [138, 82, 0] });

  let y = 37;
  const tableau = (options: UserOptions) => {
    autoTable(doc, {
      theme: "grid",
      startY: y,
      margin: { left: MARGE, right: MARGE, top: 20, bottom: 20 },
      styles: { font: "helvetica", fontSize: 8.5, cellPadding: 1.6, textColor: ENCRE, lineColor: FILET, lineWidth: 0.2, overflow: "linebreak" },
      headStyles: { fillColor: BLEU, textColor: 255, fontStyle: "bold" },
      footStyles: { fillColor: CLAIR, textColor: ENCRE, fontStyle: "bold" },
      showFoot: "lastPage",
      ...options,
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y) + 4;
  };

  const { debut, fin } = bornesMois(b);
  const p = b.detail.parametres;
  const employeur = entreprise
    ? [
        entreprise.raisonSociale,
        entreprise.adresse,
        `${entreprise.codePostal} ${entreprise.ville}`,
        `SIRET ${entreprise.siret}`,
        `NAF ${entreprise.codeNaf.split(" ")[0]}`,
        p.libelle_idcc,
      ]
    : [raison, p.libelle_idcc];
  const demi = (largeur - 2 * MARGE) / 2;
  tableau({
    head: [["Employeur", "Salarié"]],
    body: [
      [
        txt(employeur.join("\n")),
        txt(
          [
            salarie,
            `Matricule ${b.matricule}`,
            `${b.poste}, ${service(b.codeService).libelle}`,
            resumeContrat(b.detail),
            `Ancienneté depuis le ${formaterDate(b.detail.contrat.ancienneteDepuis)}`,
            `Période du ${formaterDate(debut)} au ${formaterDate(fin)}`,
          ].join("\n"),
        ),
      ],
    ],
    columnStyles: { 0: { cellWidth: demi }, 1: { cellWidth: demi } },
  });

  for (const s of sectionsBulletin(b)) {
    const net = s.total.montant === b.montants.netAPayer && s.total.libelle === "Net à payer";
    tableau({
      pageBreak: "avoid",
      head: [[txt(s.titre), "Calcul", { content: "Montant", styles: { halign: "right" } }]],
      body: s.lignes.map((l) => [txt(l.libelle), txt(l.calcul), txt(formaterEuros(l.montant))]),
      foot: [[{ content: txt(s.total.libelle), colSpan: 2 }, { content: txt(formaterEuros(s.total.montant)), styles: { halign: "right" } }]],
      ...(net && { footStyles: { fillColor: ENCRE, textColor: 255, fontStyle: "bold", fontSize: 11 } }),
      columnStyles: { 0: { cellWidth: 68 }, 2: { cellWidth: 32, halign: "right" } },
    });
  }

  const pages = doc.getNumberOfPages();
  for (let n = 1; n <= pages; n++) {
    doc.setPage(n);
    doc.setDrawColor(...FILET);
    doc.line(MARGE, hauteur - 15, droite, hauteur - 15);
    ecrire(MENTION_PEDAGOGIQUE, MARGE, hauteur - 10.5, { taille: 8, gras: true, couleur: GRIS });
    ecrire(`Document sans valeur légale${b.valideeLe ? `, paie validée le ${b.valideeLe}` : ""}`, MARGE, hauteur - 6.5, { taille: 8, couleur: GRIS });
    ecrire(`Page ${n} / ${pages}`, droite, hauteur - 6.5, { taille: 8, couleur: GRIS, aDroite: true });
  }
  return doc.output("arraybuffer");
}
