import { lireMorceauDocument } from "../donnees/actionsDocuments";
import type { DocumentAdministratif } from "../donnees/reglesDocuments";

export type Fichier = Pick<DocumentAdministratif, "id" | "morceaux" | "type_mime" | "nom_fichier">;

/** Recompose le fichier à partir de ses morceaux (accès revérifié côté serveur pour chacun). */
export async function chargerFichier(d: Fichier): Promise<Blob> {
  const parties: Uint8Array<ArrayBuffer>[] = [];
  for (let rang = 0; rang < d.morceaux; rang++) {
    const r = await lireMorceauDocument(d.id, rang);
    if (!r.ok) throw new Error(r.erreur);
    parties.push(Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0)));
  }
  return new Blob(parties, { type: d.type_mime });
}

/**
 * Consulte (nouvel onglet) ou télécharge un document. À appeler directement depuis le clic : l'onglet est ouvert
 * aussitôt (sinon bloqué par le navigateur), puis rempli une fois le fichier chargé. Lève une erreur lisible en cas d'échec.
 */
export async function ouvrirDocument(d: Fichier, telecharger: boolean): Promise<void> {
  const fenetre = telecharger ? null : window.open("", "_blank");
  try {
    const url = URL.createObjectURL(await chargerFichier(d));
    if (fenetre) fenetre.location.href = url;
    else {
      const a = document.createElement("a");
      a.href = url;
      a.download = d.nom_fichier;
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    fenetre?.close();
    throw new Error(e instanceof Error && e.message ? e.message : "Le fichier n'a pas pu être chargé.");
  }
}
