/**
 * PDF officiel d'un entretien signé (navigateur uniquement). jsPDF et jspdf-autotable sont importés au clic :
 * ils ne pèsent pas sur le chargement des pages.
 */
import type { UserOptions } from "jspdf-autotable";
import { service } from "@/core/auth/identite";
import { evalueLeTravail, formaterDate, formaterPoids, sommePoids, TYPES_CAMPAGNE, type Dossier } from "../donnees/types";

const MARGE = 14;
const BLEU: [number, number, number] = [59, 92, 205]; // #3b5ccd, couleur de la charte
const VIOLET: [number, number, number] = [102, 71, 193]; // #6647c1
const ENCRE: [number, number, number] = [12, 17, 39]; // #0c1127
const GRIS: [number, number, number] = [83, 91, 130]; // #535b82
const FILET: [number, number, number] = [211, 218, 240]; // #d3daf0
const VERT: [number, number, number] = [20, 110, 78];

/**
 * Les polices standard de jsPDF n'affichent que l'alphabet Windows-1252, et un seul caractère étranger rend toute la
 * ligne illisible : les signes courants sont remplacés par leur équivalent, les autres (emoji…) par « ? ».
 */
const txt = (s: string) =>
  s
    .normalize("NFC")
    .replace(/[\u00a0\u2000-\u200a\u202f\t]/g, " ")
    .replace(/[\u200b-\u200f\u2060\ufe0f\ufeff]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐‑–—−]/g, "-")
    .replace(/…/g, "...")
    .replace(/→/g, "->")
    .replace(/≥/g, ">=")
    .replace(/≤/g, "<=")
    .replace(/[^\n\u0020-\u007e\u00a1-\u00ffŒœŠšŽžŸ€•™]/gu, "?");

const EDITION = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" });

const nomFichier = (d: Dossier) =>
  `entretien-${d.collaborateur}-${d.campagne}`
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase() + ".pdf";

/** Construit le document ; séparé du téléchargement. */
export async function construirePdf(d: Dossier, auteur: string) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const largeur = doc.internal.pageSize.getWidth();
  const hauteur = doc.internal.pageSize.getHeight();
  const evaluateur = d.evaluateur ?? "Non désigné";
  // Parcours professionnel : ni objectifs ni évaluation globale dans le document (C. trav., art. L6315-1).
  const evalue = evalueLeTravail(d.type);
  doc.setProperties({ title: txt(`${d.campagne} - ${d.collaborateur}`), author: txt(auteur), creator: "Leonida People Platform" });

  // En-tête : deux aplats pour évoquer le dégradé de la charte sans image.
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
  doc.text("Entretiens & Performance", largeur - MARGE, 10.3, { align: "right" });

  doc.setTextColor(...ENCRE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(evalue ? "Compte rendu d'entretien" : "Compte rendu d'entretien de parcours professionnel", MARGE, 27);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...GRIS);
  doc.text(txt(`Édité le ${EDITION.format(new Date())} par ${auteur}`), MARGE, 33);

  let y = 38;
  const tableau = (options: UserOptions) => {
    autoTable(doc, {
      theme: "grid",
      startY: y,
      margin: { left: MARGE, right: MARGE, top: 20, bottom: 18 },
      styles: { font: "helvetica", fontSize: 9, cellPadding: 2, textColor: ENCRE, lineColor: FILET, lineWidth: 0.2, overflow: "linebreak" },
      headStyles: { fillColor: BLEU, textColor: 255, fontStyle: "bold", valign: "middle" },
      footStyles: { fillColor: [233, 237, 251], textColor: ENCRE, fontStyle: "bold" },
      showFoot: "lastPage",
      ...options,
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y) + 9;
  };
  /** Titre de section, sur une nouvelle page s'il ne reste pas `reserve` mm pour le début de son contenu. */
  const section = (titre: string, reserve = 32) => {
    if (y > hauteur - 18 - reserve) {
      doc.addPage();
      y = 22;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...ENCRE);
    doc.text(txt(titre), MARGE, y);
    y += 3;
  };
  const LIBELLES: UserOptions["columnStyles"] = { 0: { cellWidth: 42, fontStyle: "bold", fillColor: [245, 247, 255] } };
  /** Textes libres : intitulé à gauche, contenu à droite (coupé proprement entre deux pages s'il est long). */
  const textes = (lignes: [string, string][]) =>
    tableau({ body: lignes.map(([a, b]) => [txt(a), txt(b) || "Non renseigné"]), columnStyles: LIBELLES });

  textes([
    ["Campagne", `${d.campagne} (${TYPES_CAMPAGNE[d.type]})`],
    ["Période", `Du ${formaterDate(d.debut)} au ${formaterDate(d.cloture)}`],
    ["Collaborateur", `${d.collaborateur}, ${d.poste}, ${service(d.service).libelle}`],
    ["Évaluateur", evaluateur],
  ]);

  section(evalue ? "1. Bilan de l'année" : "1. Bilan du parcours professionnel");
  textes([
    ["Bilan du manager", d.bilanManager],
    ["Bilan du collaborateur", d.bilanCollaborateur],
  ]);

  section("2. Compétences");
  tableau({
    head: [["Compétence", "Famille", "Note", "Commentaire"]],
    body: d.competences.length
      ? d.competences.map((c) => [
          txt(c.libelle),
          txt(c.famille),
          txt(
            c.note === null
              ? "Non notée"
              : `${c.note} / 5 - ${d.libellesNotes[c.note] ?? ""}${d.mappingSur10 && c.sur10 !== null ? `\n(${c.sur10.toLocaleString("fr-FR")} / 10)` : ""}`,
          ),
          txt(c.commentaire) || "-",
        ])
      : [[{ content: "Aucune compétence évaluée.", colSpan: 4 }]],
    columnStyles: { 0: { cellWidth: 45, fontStyle: "bold" }, 1: { cellWidth: 28 }, 2: { cellWidth: 38 } },
  });

  if (evalue) {
    section("3. Objectifs de l'année suivante");
    tableau({
      head: [["N°", "Objectif", "Indicateur", "Échéance", "Poids"]],
      body: d.objectifs.length
        ? d.objectifs.map((o, i) => [
            String(i + 1),
            txt(o.intitule),
            txt(o.indicateur) || "-",
            o.echeance ? formaterDate(o.echeance) : "-",
            o.poids === null ? "-" : txt(formaterPoids(o.poids)),
          ])
        : [[{ content: "Aucun objectif enregistré.", colSpan: 5 }]],
      foot: d.objectifs.length ? [[{ content: "Total", colSpan: 4 }, { content: txt(formaterPoids(sommePoids(d.objectifs))), styles: { halign: "right" } }]] : undefined,
      columnStyles: { 0: { cellWidth: 10, halign: "center" }, 1: { cellWidth: 62, fontStyle: "bold" }, 3: { cellWidth: 23 }, 4: { cellWidth: 18, halign: "right" } },
    });
  }

  section(`${evalue ? 4 : 3}. Souhaits d'évolution du collaborateur`);
  textes([
    ["Mobilité interne", d.mobilite],
    ["Formation souhaitée", d.formation],
    ["Évolution de poste", d.evolution],
  ]);

  section(evalue ? "5. Évaluation globale" : "4. Commentaire du collaborateur");
  textes([
    ...(evalue
      ? ([["Note globale", d.noteGlobale === null ? "Non évaluée" : `${d.noteGlobale} / 5 - ${d.libellesEval[d.noteGlobale] ?? ""}`]] as [string, string][])
      : []),
    ["Commentaire du collaborateur", d.commentaire],
  ]);

  section("Double validation", 48);
  tableau({
    pageBreak: "avoid",
    head: [["Collaborateur", "Évaluateur"]],
    body: [
      [
        txt(`${d.collaborateur}\n\nVu et pris connaissance\nle ${d.vuLe ?? "-"} (heure de Paris)`),
        txt(`${evaluateur}\n\nFinalisé\nle ${d.finaliseLe ?? "-"} (heure de Paris)`),
      ],
      [
        { content: "Signé électroniquement", styles: { fontStyle: "bold", textColor: VERT } },
        { content: "Signé électroniquement", styles: { fontStyle: "bold", textColor: VERT } },
      ],
    ],
    styles: { font: "helvetica", fontSize: 10, cellPadding: 3, textColor: ENCRE, lineColor: FILET, lineWidth: 0.2 },
    columnStyles: { 0: { cellWidth: (largeur - 2 * MARGE) / 2 }, 1: { cellWidth: (largeur - 2 * MARGE) / 2 } },
  });

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...FILET);
    doc.line(MARGE, hauteur - 12, largeur - MARGE, hauteur - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRIS);
    doc.text(txt(`Leonida - dossier n° ${d.id} - ${d.collaborateur} - document confidentiel`), MARGE, hauteur - 7.5);
    doc.text(`Page ${p} / ${pages}`, largeur - MARGE, hauteur - 7.5, { align: "right" });
  }
  return doc;
}

export async function telechargerPdf(d: Dossier, auteur: string) {
  (await construirePdf(d, auteur)).save(nomFichier(d));
}
