import "server-only";
import { MIME_CV, type FormatCv } from "./types";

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
