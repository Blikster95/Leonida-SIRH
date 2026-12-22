/**
 * Petits utilitaires purs communs aux modules (aucun accès base, utilisables côté serveur et client).
 */

/** Date du jour à Paris au format « AAAA-MM-JJ ». */
export const aujourdhuiParis = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });

/** Forme d'une date « AAAA-MM-JJ » (sans contrôle de validité du calendrier). */
export const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Protection CSV : un texte lu comme une formule par Excel ou LibreOffice (=, +, -, @, y compris en pleine chasse, après des
 * blancs) est précédé d'une apostrophe. À appliquer aux textes avant l'échappement des guillemets, dans tout export CSV.
 */
export const neutraliserFormule = (texte: string) => (/^[\s\0]*[=+\-@＝＋－＠]/.test(texte) || /^[\t\r\n]/.test(texte) ? `'${texte}` : texte);

/** Identifiant entier strictement positif, sinon null (« 12 » → 12, « abc », « 0 », « 1.5 » → null). */
export const idPositif = (v: unknown): number | null => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};
