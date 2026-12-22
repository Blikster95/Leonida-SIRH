import type { Metadonnees, ValeurJson } from "./types";

export const MASQUE = "[MASQUÉ]";

/** Clés dont la valeur n'est jamais journalisée, comparées en snake_case sans accents (« motDePasse » → « mot_de_passe »). */
const CLE_SENSIBLE =
  /(^|_)(mot_?de_?passe|mdp|password|passwd|pwd|secret|token|jeton|cookie|authorization|code_hash|hash|nir|iban|bic|rib)(_|$)|secu(rite)?_?sociale|num(ero)?_?secu/;

// En cas de doute, on masque : un long numéro quelconque peut être pris pour un NIR ou un IBAN, jamais l'inverse.
const IBAN = /\b[A-Z]{2}\d{2}(?:[\s.-]?[A-Z0-9]){11,30}\b/gi;
const NIR = /\b[1-478][\s.-]?\d{2}[\s.-]?\d{2}[\s.-]?\d[\dAB][\s.-]?\d{3}[\s.-]?\d{3}(?:[\s.-]?\d{2})?\b/gi;

const normaliser = (cle: string) =>
  cle
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_");

/** Identifiants techniques (UUID de session, empreinte d'action) : jamais un IBAN, à garder intacts. */
const TECHNIQUE = /^([0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{40,})$/;

export const masquerTexte = (texte: string) => (TECHNIQUE.test(texte) ? texte : texte.replace(IBAN, MASQUE).replace(NIR, MASQUE));

/** Texte borné et sans caractère refusé par jsonb : une saisie piégée ne doit pas empêcher d'écrire la trace. */
const nettoyer = (texte: string) => masquerTexte(texte).slice(0, 500).replaceAll("\0", "").toWellFormed();

function masquerValeur(v: ValeurJson): ValeurJson {
  if (typeof v === "string") return nettoyer(v);
  if (typeof v === "number") return masquerTexte(String(v)) === String(v) ? v : MASQUE;
  if (Array.isArray(v)) return v.map(masquerValeur);
  if (v && typeof v === "object") return masquerMetadonnees(v);
  return v;
}

/** Copie des métadonnées sans mot de passe, secret, NIR ni IBAN, à toute profondeur. */
export function masquerMetadonnees(m: Metadonnees): Metadonnees {
  return Object.fromEntries(
    Object.entries(m).map(([cle, v]) => [
      masquerTexte(cle),
      CLE_SENSIBLE.test(normaliser(cle)) && v !== null && typeof v !== "boolean" ? MASQUE : masquerValeur(v),
    ]),
  );
}
