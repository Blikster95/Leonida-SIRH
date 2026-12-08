import type { ChampCooptation, Parametres } from "./types";

/*
 * Règles de saisie du formulaire de cooptation (L1-04, L1-05), pures et partagées :
 * le navigateur les applique en temps réel, le serveur les rejoue toutes avant l'enregistrement.
 */

export const MAX_NOM = 80;
export const MAX_TEXTE = 2000;
export const MAX_EMAIL = 254;

/** Format d'adresse volontairement simple et strict : local@domaine.tld, sans espace. */
const RE_EMAIL = /^[^\s@<>()[\]\\,;:"]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;
/** Téléphone : chiffres, espaces, points, tirets, parenthèses, « + » initial ; 8 à 15 chiffres. */
const RE_TELEPHONE = /^\+?[0-9 .\-()]{8,22}$/;
/** Profil public LinkedIn uniquement (évite les liens arbitraires dans l'écran production). */
const RE_LINKEDIN = /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9\-_%]{2,100}\/?$/;

/** « Élodie  DUPONT-Martin » -> « elodie dupont-martin » : base de la détection des doublons. */
export const cleNom = (prenom: string, nom: string) =>
  `${prenom} ${nom}`
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("fr")
    .replace(/\s+/g, " ")
    .trim();

export const normaliserEmail = (email: string) => email.trim().toLowerCase();

export type SaisieCooptation = {
  idOffre: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  linkedin: string;
  relation: string;
  relationPrecision: string;
  motivation: string;
  commentaire: string;
  information: boolean;
};

export const MAX_PRECISION = 120;
/** La valeur « Autre » de la liste des relations ouvre un champ de précision. */
export const estRelationAutre = (relation: string) => relation.trim().toLocaleLowerCase("fr") === "autre";

export type ReglesSaisie = Pick<Parametres, "relations" | "commentaireObligatoire">;

/** Message d'erreur d'un champ, ou `null` s'il est valide. */
export function verifierChamp(champ: ChampCooptation, s: SaisieCooptation, r: ReglesSaisie): string | null {
  const v = (x: string) => x.trim();
  switch (champ) {
    case "idOffre":
      return v(s.idOffre) ? null : "Choisissez l’offre concernée.";
    case "nom":
    case "prenom": {
      const libelle = champ === "nom" ? "le nom" : "le prénom";
      if (!v(s[champ])) return `Indiquez ${libelle} de la personne recommandée.`;
      if (v(s[champ]).length > MAX_NOM) return `${MAX_NOM} caractères au maximum.`;
      return /^[\p{L}][\p{L}\p{M} '’.-]*$/u.test(v(s[champ])) ? null : "Lettres, espaces, apostrophes et tirets uniquement.";
    }
    case "email":
      if (!v(s.email)) return "Indiquez l’adresse e-mail de la personne recommandée.";
      if (v(s.email).length > MAX_EMAIL) return `${MAX_EMAIL} caractères au maximum.`;
      return RE_EMAIL.test(v(s.email)) ? null : "Format attendu : prenom.nom@domaine.fr";
    case "telephone":
      if (!v(s.telephone)) return null;
      return RE_TELEPHONE.test(v(s.telephone)) && /^(\D*\d){8,15}\D*$/.test(v(s.telephone))
        ? null
        : "Format attendu : 06 12 34 56 78 ou +33 6 12 34 56 78";
    case "linkedin":
      if (!v(s.linkedin)) return null;
      return RE_LINKEDIN.test(v(s.linkedin)) ? null : "Format attendu : https://www.linkedin.com/in/identifiant";
    case "relation":
      return r.relations.includes(s.relation) ? null : "Choisissez votre relation avec la personne recommandée.";
    case "relationPrecision":
      // Recette C-18 : « Autre » demande une précision libre.
      if (!estRelationAutre(s.relation)) return null;
      if (!v(s.relationPrecision)) return "Précisez votre relation avec la personne recommandée.";
      return v(s.relationPrecision).length > MAX_PRECISION ? `${MAX_PRECISION} caractères au maximum.` : null;
    case "motivation":
      if (!v(s.motivation)) return "Expliquez en quelques mots pourquoi vous recommandez cette personne.";
      return v(s.motivation).length > MAX_TEXTE ? `${MAX_TEXTE} caractères au maximum.` : null;
    case "commentaire":
      if (r.commentaireObligatoire && !v(s.commentaire)) return "Le commentaire est obligatoire.";
      return v(s.commentaire).length > MAX_TEXTE ? `${MAX_TEXTE} caractères au maximum.` : null;
    case "information":
      return s.information ? null : "Confirmez avoir informé la personne recommandée.";
    case "cv":
      return null; // Contrôlé à part (taille et format réel), voir `verifierCv`.
  }
}

export const CHAMPS_SAISIE: ChampCooptation[] = [
  "idOffre",
  "prenom",
  "nom",
  "email",
  "telephone",
  "linkedin",
  "relation",
  "relationPrecision",
  "motivation",
  "commentaire",
  "information",
];

export function verifierSaisie(s: SaisieCooptation, r: ReglesSaisie): Partial<Record<ChampCooptation, string>> {
  const erreurs: Partial<Record<ChampCooptation, string>> = {};
  for (const c of CHAMPS_SAISIE) {
    const e = verifierChamp(c, s, r);
    if (e) erreurs[c] = e;
  }
  return erreurs;
}

/** Contrôle rapide côté navigateur (taille, extension) ; le serveur vérifie en plus le contenu réel. */
export function verifierCv(fichier: { name: string; size: number } | null, tailleMaxKo: number, formats: string[]): string | null {
  if (!fichier || fichier.size === 0) return null;
  if (fichier.size > tailleMaxKo * 1024) return `Le CV ne peut pas dépasser ${tailleMaxKo} Ko.`;
  const ext = fichier.name.split(".").pop()?.toUpperCase() ?? "";
  return formats.includes(ext) ? null : `Formats acceptés : ${formats.join(", ")}.`;
}
