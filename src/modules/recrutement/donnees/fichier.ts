import "server-only";
import { MIME_CV, type FormatCv } from "./types";
import { MIME_PIECE_JOINTE, type FormatPieceJointe } from "./typesPilotage";

export type CvLu = { nom: string; type: string; contenu: Buffer };

/** Format réel lu dans les premiers octets : l'extension et le type annoncés par le navigateur ne prouvent rien. */
function formatReel(b: Buffer, nom: string): FormatCv | null {
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return "PDF";
  // DOCX = archive ZIP contenant « word/ » ; l'extension départage des autres formats Office.
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04 && /\.docx$/i.test(nom) && b.includes("word/")) return "DOCX";
  return null;
}

/** Lit le champ `champ` (`cv` par défaut) : `null` si absent. Contrôles : taille, format réel autorisé, nom nettoyé. */
export async function lireCv(f: FormData, tailleMaxKo: number, formats: FormatCv[], champ = "cv", libelle = "Le CV"): Promise<{ cv: CvLu | null; erreur?: string }> {
  const brut = f.get(champ);
  if (!(brut instanceof File) || brut.size === 0) return { cv: null };
  if (brut.size > tailleMaxKo * 1024) return { cv: null, erreur: `${libelle} ne peut pas dépasser ${tailleMaxKo} Ko.` };
  const contenu = Buffer.from(await brut.arrayBuffer());
  const format = formatReel(contenu, brut.name);
  if (!format || !formats.includes(format)) return { cv: null, erreur: `${libelle} : formats acceptés ${formats.join(", ")}.` };
  const nom = (brut.name.split(/[\\/]/).pop() ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200) || "cv";
  return { cv: { nom, type: MIME_CV[format], contenu } };
}

// ------------------------------------------------------------------------------------------------
// Pièces jointes (demandes, offres, documents des candidatures) : PDF, DOCX, XLSX, PNG, JPG.
// ------------------------------------------------------------------------------------------------

export type PieceLue = { nom: string; type: string; contenu: Buffer };

/** Format réel d'une pièce jointe, lu dans ses premiers octets (l'extension seule ne prouve rien). */
function formatPieceJointe(b: Buffer, nom: string): FormatPieceJointe | null {
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return "PDF";
  if (b[0] === 0x89 && b.subarray(1, 4).toString("latin1") === "PNG") return "PNG";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "JPG";
  // Formats Office = archive ZIP ; le dossier interne et l'extension départagent Word et Excel.
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) {
    if (/\.docx$/i.test(nom) && b.includes("word/")) return "DOCX";
    if (/\.xlsx$/i.test(nom) && b.includes("xl/")) return "XLSX";
  }
  return null;
}

const nettoyerNom = (nom: string) => (nom.split(/[\/]/).pop() ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200) || "document";

/**
 * Lit les fichiers du champ `champ` (plusieurs possibles). Contrôles : nombre, taille cumulée de l'envoi
 * (limite technique des Server Actions), format réel autorisé, nom nettoyé. Aucun fichier : liste vide.
 */
export async function lirePiecesJointes(
  f: FormData,
  o: { champ?: string; tailleMaxKo: number; formats: FormatPieceJointe[]; maxFichiers: number },
): Promise<{ pieces: PieceLue[]; erreur?: string }> {
  const fichiers = f.getAll(o.champ ?? "pieces").filter((x): x is File => x instanceof File && x.size > 0);
  if (!fichiers.length) return { pieces: [] };
  if (fichiers.length > o.maxFichiers) return { pieces: [], erreur: `${o.maxFichiers} pièce(s) jointe(s) au maximum.` };
  const total = fichiers.reduce((n, x) => n + x.size, 0);
  if (total > o.tailleMaxKo * 1024)
    return { pieces: [], erreur: `Les pièces jointes envoyées en une fois ne peuvent pas dépasser ${o.tailleMaxKo} Ko au total : ajoutez-les en plusieurs fois.` };
  const pieces: PieceLue[] = [];
  for (const x of fichiers) {
    const contenu = Buffer.from(await x.arrayBuffer());
    const format = formatPieceJointe(contenu, x.name);
    if (!format || !o.formats.includes(format)) return { pieces: [], erreur: `« ${nettoyerNom(x.name)} » : formats acceptés ${o.formats.join(", ")}.` };
    pieces.push({ nom: nettoyerNom(x.name), type: MIME_PIECE_JOINTE[format], contenu });
  }
  return { pieces };
}
