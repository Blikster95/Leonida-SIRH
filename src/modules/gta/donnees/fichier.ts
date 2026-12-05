import "server-only";
import { MAX_JUSTIFICATIF, type TypeJustificatif } from "./types";

/** Justificatif contrôlé, prêt à être enregistré dans `public.gta_justificatifs`. */
export type FichierLu = { nom: string; type: TypeJustificatif; contenu: Buffer };

/** Type réel du fichier, lu dans ses premiers octets (l'extension et le type annoncés ne prouvent rien). */
function typeReel(b: Buffer): TypeJustificatif | null {
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return null;
}

/**
 * Lit le champ `justificatif` d'un formulaire. `null` : aucun fichier envoyé.
 * Contrôles : taille (900 Ko), format réel (PDF, JPG, PNG) et nom nettoyé.
 */
export async function lireFichier(f: FormData): Promise<{ fichier: FichierLu | null; erreur?: string }> {
  const brut = f.get("justificatif");
  if (!(brut instanceof File) || brut.size === 0) return { fichier: null };
  if (brut.size > MAX_JUSTIFICATIF)
    return { fichier: null, erreur: `Le justificatif ne peut pas dépasser ${Math.round(MAX_JUSTIFICATIF / 1024)} Ko.` };
  const contenu = Buffer.from(await brut.arrayBuffer());
  const type = typeReel(contenu);
  if (!type) return { fichier: null, erreur: "Le justificatif doit être un fichier PDF, JPG ou PNG." };
  // Pas de chemin ni de caractère de contrôle, 200 caractères au plus.
  const nom = (brut.name.split(/[\\/]/).pop() ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200) || "justificatif";
  return { fichier: { nom, type, contenu } };
}
