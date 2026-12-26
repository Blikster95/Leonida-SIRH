/** Dossier personnel : types, listes de choix et contrôles partagés entre l'écran et les actions serveur. */

export const CIVILITES = { M: "M.", MME: "Mme" } as const;
export const SITUATIONS = {
  CELIBATAIRE: "Célibataire",
  MARIE: "Marié(e)",
  PACSE: "Pacsé(e)",
  DIVORCE: "Divorcé(e)",
  VEUF: "Veuf(ve)",
} as const;
/** Situations ouvrant la saisie du conjoint / partenaire de PACS. */
export const avecConjoint = (situation: string) => situation === "MARIE" || situation === "PACSE";
export const METHODES = { ESPECE: "Espèce", CHEQUE: "Chèque", RIB: "RIB" } as const;
export const LIENS_URGENCE = ["Conjoint(e)", "Parent", "Enfant", "Frère / sœur", "Proche"];

/** Rétention d'un dossier après la sortie du salarié. */
export const ANNEES_RETENTION = 3;

/** Champs du formulaire (texte, chaîne vide = non renseigné). Nom, prénom et naissance vivent dans la table centrale. */
export type ValeursDossier = {
  civilite: string;
  nom: string;
  nom_jeune_fille: string;
  prenom: string;
  situation_familiale: string;
  conjoint_nom: string;
  numero_secu: string;
  date_naissance: string;
  departement_naissance: string;
  ville_naissance: string;
  pays_naissance: string;
  adresse_1: string;
  adresse_2: string;
  code_postal: string;
  ville: string;
  telephone_perso: string;
  email_perso: string;
  urgence_nom: string;
  urgence_lien: string;
  urgence_telephone: string;
  methode_remuneration: string;
  iban: string;
  bic: string;
  nom_banque: string;
};

/** Champs propres au dossier personnel (table adp_dossiers_personnels). */
export const CHAMPS_DOSSIER = [
  "civilite",
  "nom_jeune_fille",
  "situation_familiale",
  "conjoint_nom",
  "numero_secu",
  "departement_naissance",
  "ville_naissance",
  "pays_naissance",
  "adresse_1",
  "adresse_2",
  "code_postal",
  "ville",
  "telephone_perso",
  "email_perso",
  "urgence_nom",
  "urgence_lien",
  "urgence_telephone",
  "methode_remuneration",
  "iban",
  "bic",
  "nom_banque",
] as const satisfies readonly (keyof ValeursDossier)[];

/** Champs chiffrés en base et jamais envoyés en clair avec le dossier (voir `revelation.ts`). */
export const CHAMPS_SENSIBLES = ["numero_secu", "iban"] as const satisfies readonly (keyof ValeursDossier)[];
export type ChampSensibleDossier = (typeof CHAMPS_SENSIBLES)[number];
/** Remplace une valeur enregistrée ; renvoyé tel quel au serveur, il signifie « inchangé ». Longueur fixe. */
export const MASQUE_SENSIBLE = "•".repeat(15);

/** Enfant / personne à charge ; `id` absent = ligne pas encore enregistrée. */
export type PersonneACharge = { id?: number; cle: string; nom: string; prenom: string; date_naissance: string };

export type ResultatDossier =
  | { ok: true; message: string; valeurs: ValeursDossier; personnes: PersonneACharge[] }
  | { ok: false; erreur: string; champs?: Partial<Record<keyof ValeursDossier, string>> };

export const estDateIso = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);

const sansEspaces = (s: string) => s.replace(/\s+/g, "");

/** Valeurs mises au format de stockage (espaces retirés, majuscules, coordonnées bancaires vidées hors RIB). */
export function normaliserDossier(v: ValeursDossier): ValeursDossier {
  const t = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === "string" ? x.trim().replace(/\s{2,}/g, " ") : ""])) as ValeursDossier;
  const rib = t.methode_remuneration === "RIB";
  return {
    ...t,
    nom: t.nom.toUpperCase(),
    nom_jeune_fille: t.nom_jeune_fille.toUpperCase(),
    numero_secu: sansEspaces(t.numero_secu),
    email_perso: t.email_perso.toLowerCase(),
    iban: rib ? sansEspaces(t.iban).toUpperCase() : "",
    bic: rib ? sansEspaces(t.bic).toUpperCase() : "",
    nom_banque: rib ? t.nom_banque : "",
    conjoint_nom: avecConjoint(t.situation_familiale) ? t.conjoint_nom : "",
  };
}

/** IBAN : format et clé de contrôle (modulo 97). */
function ibanValide(iban: string): boolean {
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const chiffres = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let reste = 0;
  for (const c of chiffres) reste = (reste * 10 + Number(c)) % 97;
  return reste === 1;
}

export const TELEPHONE = /^\+?[0-9 .()-]{6,20}$/;
const LONGUEURS: Partial<Record<keyof ValeursDossier, number>> = {
  nom: 80, prenom: 80, nom_jeune_fille: 80, departement_naissance: 60, ville_naissance: 80, pays_naissance: 60,
  adresse_1: 120, adresse_2: 120, ville: 80, urgence_nom: 120, urgence_lien: 60, conjoint_nom: 120, nom_banque: 80, email_perso: 120,
};

/** Erreurs par champ, sur des valeurs normalisées (objet vide = dossier valide). */
export function erreursDossier(v: ValeursDossier, aujourdhui: string): Partial<Record<keyof ValeursDossier, string>> {
  const e: Partial<Record<keyof ValeursDossier, string>> = {};
  if (!v.nom) e.nom = "Le nom est obligatoire.";
  if (!v.prenom) e.prenom = "Le prénom est obligatoire.";
  if (!v.date_naissance) e.date_naissance = "La date de naissance est obligatoire.";
  else if (!estDateIso(v.date_naissance) || v.date_naissance > aujourdhui || v.date_naissance < "1900-01-01")
    e.date_naissance = "Date de naissance invalide.";
  for (const [k, max] of Object.entries(LONGUEURS) as [keyof ValeursDossier, number][]) {
    if (v[k].length > max) e[k] ??= `${max} caractères au maximum.`;
  }
  if (v.civilite && !(v.civilite in CIVILITES)) e.civilite = "Civilité invalide.";
  if (v.situation_familiale && !(v.situation_familiale in SITUATIONS)) e.situation_familiale = "Situation invalide.";
  if (v.methode_remuneration && !(v.methode_remuneration in METHODES)) e.methode_remuneration = "Méthode invalide.";
  if (v.numero_secu && v.numero_secu !== MASQUE_SENSIBLE && !/^[0-9]{15}$/.test(v.numero_secu)) e.numero_secu = "Le numéro de sécurité sociale doit comporter exactement 15 chiffres.";
  if (v.code_postal && !/^[0-9A-Za-z -]{3,10}$/.test(v.code_postal)) e.code_postal = "Code postal invalide.";
  if (v.telephone_perso && !TELEPHONE.test(v.telephone_perso)) e.telephone_perso = "Numéro de téléphone invalide.";
  if (v.urgence_telephone && !TELEPHONE.test(v.urgence_telephone)) e.urgence_telephone = "Numéro de téléphone invalide.";
  if (v.email_perso && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email_perso)) e.email_perso = "Adresse mail invalide.";
  if (v.iban && v.iban !== MASQUE_SENSIBLE && !ibanValide(v.iban)) e.iban = "IBAN invalide (format ou clé de contrôle).";
  if (v.bic && !/^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v.bic)) e.bic = "BIC invalide (8 ou 11 caractères).";
  return e;
}

/** Erreur de saisie d'une personne à charge, ou null. */
export function erreurPersonne(p: Pick<PersonneACharge, "nom" | "prenom" | "date_naissance">, aujourdhui: string): string | null {
  if (!p.nom.trim() || !p.prenom.trim()) return "Le nom et le prénom sont obligatoires.";
  if (p.nom.trim().length > 80 || p.prenom.trim().length > 80) return "80 caractères au maximum pour le nom et le prénom.";
  if (!estDateIso(p.date_naissance) || p.date_naissance > aujourdhui || p.date_naissance < "1900-01-01") return "Date de naissance invalide.";
  return null;
}

/** Âge en années révolues à la date du jour. */
export function age(naissance: string, aujourdhui: string): number {
  const [a, m, j] = naissance.split("-").map(Number);
  const [ra, rm, rj] = aujourdhui.split("-").map(Number);
  return ra - a - (rm < m || (rm === m && rj < j) ? 1 : 0);
}

/** Date + N années (« AAAA-MM-JJ »). */
export function plusAnnees(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() + n);
  return d.toISOString().slice(0, 10);
}
