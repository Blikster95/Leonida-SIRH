import { lireMorceauDocument } from "../donnees/actionsDocuments";
import type { DocumentAdministratif } from "../donnees/reglesDocuments";

export type Fichier = Pick<DocumentAdministratif, "id" | "morceaux" | "type_mime" | "nom_fichier">;

/** Lecture d'un morceau de fichier (Server Action qui revérifie l'accès) : documents administratifs par défaut. */
export type LireMorceau = (id: number, rang: number) => Promise<{ ok: true; base64: string } | { ok: false; erreur: string }>;

/** Recompose le fichier à partir de ses morceaux (accès revérifié côté serveur pour chacun). */
export async function chargerFichier(d: Fichier, lire: LireMorceau = lireMorceauDocument): Promise<Blob> {
  const parties: Uint8Array<ArrayBuffer>[] = [];
  for (let rang = 0; rang < d.morceaux; rang++) {
    const r = await lire(d.id, rang);
    if (!r.ok) throw new Error(r.erreur);
    parties.push(Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0)));
  }
  return new Blob(parties, { type: d.type_mime });
}

/**
 * Consulte (nouvel onglet) ou télécharge un document. À appeler directement depuis le clic : l'onglet est ouvert
 * aussitôt (sinon bloqué par le navigateur), puis rempli une fois le fichier chargé. Lève une erreur lisible en cas d'échec.
 */
export async function ouvrirDocument(d: Fichier, telecharger: boolean, lire?: LireMorceau): Promise<void> {
  const fenetre = telecharger ? null : window.open("", "_blank");
  try {
    const url = URL.createObjectURL(await chargerFichier(d, lire));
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

/** Envoie un fichier par morceaux de `taille` octets via `ajouter`, en signalant la progression (0 à 1). */
export async function envoyerParMorceaux(
  fichier: File,
  id: number,
  taille: number,
  ajouter: (f: FormData) => Promise<{ ok: true } | { ok: false; erreur: string }>,
  progression: (p: number) => void,
) {
  const morceaux = Math.ceil(fichier.size / taille);
  for (let rang = 0; rang < morceaux; rang++) {
    const f = new FormData();
    f.set("id", String(id));
    f.set("rang", String(rang));
    f.set("morceau", fichier.slice(rang * taille, (rang + 1) * taille));
    const r = await ajouter(f);
    if (!r.ok) throw new Error(r.erreur);
    progression((rang + 1) / morceaux);
  }
}
