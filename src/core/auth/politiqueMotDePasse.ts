/** Politique de mot de passe, partagée par le serveur, le formulaire et `scripts/creer-comptes.mjs` (aucun import). */
export const LONGUEUR_MIN = 12;
export const LONGUEUR_MAX = 100;

const REGLES: [string, (s: string) => boolean][] = [
  [`${LONGUEUR_MIN} caractères au moins`, (s) => Array.from(s).length >= LONGUEUR_MIN],
  [`${LONGUEUR_MAX} caractères au plus`, (s) => s.length <= LONGUEUR_MAX],
  ["une majuscule", (s) => /\p{Lu}/u.test(s)],
  ["une minuscule", (s) => /\p{Ll}/u.test(s)],
  ["un chiffre", (s) => /\d/.test(s)],
  ["un caractère spécial", (s) => /[^\p{L}\p{N}\s]/u.test(s)],
];

export const RESUME_POLITIQUE = `${LONGUEUR_MIN} caractères au moins, avec une majuscule, une minuscule, un chiffre et un caractère spécial.`;

/** Règles non respectées ; liste vide si le mot de passe est conforme. */
export const defautsMotDePasse = (motDePasse: string) => REGLES.filter(([, ok]) => !ok(motDePasse)).map(([libelle]) => libelle);
