import "server-only";
import { MIME_FICHIER, type FormatFichier } from "./types";

export type FichierLu = { nom: string; type: string; contenu: Buffer };

/** Format réel lu dans les premiers octets : l'extension et le type annoncés par le navigateur ne prouvent rien. */
function formatReel(b: Buffer, nom: string): FormatFichier | null {
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return "PDF";
  if (b[0] === 0x89 && b.subarray(1, 4).toString("latin1") === "PNG") return "PNG";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "JPG";
  // Formats Office = archive ZIP ; le dossier interne et l'extension départagent Word, PowerPoint et Excel.
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) {
    if (/\.docx$/i.test(nom) && b.includes("word/")) return "DOCX";
    if (/\.pptx$/i.test(nom) && b.includes("ppt/")) return "PPTX";
    if (/\.xlsx$/i.test(nom) && b.includes("xl/")) return "XLSX";
  }
  return null;
}

const nettoyerNom = (nom: string) => (nom.split(/[\/]/).pop() ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200) || "support";

/** Lit les fichiers du champ `supports` : taille cumulée, format réel autorisé, nom nettoyé. */
export async function lireFichiers(f: FormData, o: { tailleMaxKo: number; formats: FormatFichier[]; maxFichiers: number }): Promise<{ fichiers: FichierLu[]; erreur?: string }> {
  const brut = f.getAll("supports").filter((x): x is File => x instanceof File && x.size > 0);
  if (!brut.length) return { fichiers: [] };
  if (brut.length > o.maxFichiers) return { fichiers: [], erreur: `${o.maxFichiers} fichiers au maximum par envoi.` };
  if (brut.reduce((n, x) => n + x.size, 0) > o.tailleMaxKo * 1024) return { fichiers: [], erreur: `Envoi limité à ${o.tailleMaxKo} Ko au total : envoyez les fichiers en plusieurs fois.` };
  const fichiers: FichierLu[] = [];
  for (const x of brut) {
    const contenu = Buffer.from(await x.arrayBuffer());
    const format = formatReel(contenu, x.name);
    if (!format || !o.formats.includes(format)) return { fichiers: [], erreur: `« ${nettoyerNom(x.name)} » : formats acceptés ${o.formats.join(", ")}.` };
    fichiers.push({ nom: nettoyerNom(x.name), type: MIME_FICHIER[format], contenu });
  }
  return { fichiers };
}
