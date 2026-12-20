import type { UserOptions } from "jspdf-autotable";

/** Export des données personnelles (art. 15 et 20) : format du fichier JSON, demande et mise en page PDF, côté navigateur. */
export type ExportRgpd = {
  format: "leonida-rgpd-1";
  genere_le: string;
  personne: string;
  /** Informations dues avec la copie des données (art. 15 §1). */
  information: Record<string, string>;
  /** `relire` : appréciation interne, à relire par le RH avant remise (droits des tiers). */
  donnees: { titre: string; relire?: boolean; lignes: Record<string, unknown>[] }[];
};
export type DemandeExport = { type: "MOI" } | { type: "SALARIE"; matricule: number } | { type: "CANDIDAT"; email: string };

/** jsPDF n'affiche que l'alphabet Windows-1252 : équivalents des signes courants, « ? » pour le reste. */
const txt = (s: string) =>
  s
    .normalize("NFC")
    .replace(/[\u00a0\u2000-\u200a\u202f\t]/g, " ")
    .replace(/[\u200b-\u200f\u2060\ufe0f\ufeff\r]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐‑–—−]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\n\u0020-\u007e\u00a1-\u00ffŒœŠšŽžŸ€•™]/gu, "?");

const libelle = (cle: string) => cle.charAt(0).toUpperCase() + cle.slice(1).replaceAll("_", " ");
const PARIS = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });

function valeur(v: unknown): string {
  if (v === null || v === undefined || v === "") return "-";
  if (typeof v === "boolean") return v ? "Oui" : "Non";
  if (Array.isArray(v)) return v.map(valeur).join(", ") || "-";
  if (typeof v === "object") return JSON.stringify(v);
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.split("-").reverse().join("/");
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s) && !Number.isNaN(Date.parse(s)) ? PARIS.format(new Date(s)) : s;
}

export async function construirePdfRgpd(e: ExportRgpd): Promise<Blob> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = 18;
  const titre = (s: string, taille: number) => {
    if (y > 260) {
      doc.addPage();
      y = 18;
    }
    doc.setFont("helvetica", "bold").setFontSize(taille).setTextColor(12, 17, 39);
    const lignes = doc.splitTextToSize(txt(s), 182) as string[];
    doc.text(lignes, 14, y);
    y += lignes.length * taille * 0.45 + 2;
  };
  const tableau = (lignes: [string, string][], options: UserOptions = {}) => {
    autoTable(doc, {
      body: lignes.map(([a, b]) => [txt(a), txt(b)]),
      startY: y,
      margin: { left: 14, right: 14, bottom: 16 },
      theme: "grid",
      styles: { font: "helvetica", fontSize: 8.5, cellPadding: 1.6, textColor: [12, 17, 39], lineColor: [211, 218, 240], lineWidth: 0.2, overflow: "linebreak" },
      columnStyles: { 0: { cellWidth: 48, fontStyle: "bold", fillColor: [245, 247, 255] } },
      ...options,
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y) + 4;
  };
  titre("Données personnelles (RGPD, articles 15 et 20)", 15);
  tableau([["Personne", e.personne], ["Édité le", PARIS.format(new Date(e.genere_le))], ...Object.entries(e.information).map(([k, v]): [string, string] => [libelle(k), v])]);
  for (const s of e.donnees) {
    y += 3;
    titre(`${s.titre}${s.relire ? " (à relire avant remise)" : ""}`, 11);
    if (!s.lignes.length) tableau([["Contenu", "Aucune donnée"]]);
    for (const l of s.lignes) tableau(Object.entries(l).map(([k, v]) => [libelle(k), valeur(v)]));
  }
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p).setFont("helvetica", "normal").setFontSize(8).setTextColor(83, 91, 130);
    doc.text(`Document confidentiel - page ${p} / ${pages}`, 105, 290, { align: "center" });
  }
  return doc.output("blob");
}

/** Demande l'export au serveur puis télécharge le fichier. Renvoie un message d'erreur, ou null. */
export async function telechargerExportRgpd(demande: DemandeExport, format: "json" | "pdf"): Promise<string | null> {
  try {
    const r = await fetch("/api/rgpd/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(demande) });
    if (!r.ok) return ((await r.json().catch(() => null)) as { erreur?: string } | null)?.erreur ?? "Export impossible.";
    const contenu = (await r.json()) as ExportRgpd;
    const fichier = format === "pdf" ? await construirePdfRgpd(contenu) : new Blob([JSON.stringify(contenu, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(fichier);
    const a = document.createElement("a");
    a.href = url;
    a.download = `donnees-personnelles-${contenu.genere_le.slice(0, 10)}.${format}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return null;
  } catch {
    return "Le serveur n'a pas répondu. Réessayez.";
  }
}
