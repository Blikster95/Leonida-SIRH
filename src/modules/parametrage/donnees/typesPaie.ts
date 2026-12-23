/** Types, champs et contrôles partagés (serveur et navigateur) de l'onglet « Paie » (`public.paie_parametres`, migration 0054). */

export const MENTION_PEDAGOGIQUE = "Simulation pédagogique : cotisations forfaitaires, non conformes à la législation.";

export type PalierAnciennete = { annees: number; taux: number };

type ChampNombre = { colonne: string; libelle: string; type: "nombre"; unite: string; min: number; max: number; entier?: true };
type ChampTexte = {
  colonne: string;
  libelle: string;
  type: "texte";
  max: number;
  /** Vide accepté (enregistré à null). */
  facultatif?: true;
  /** Forme attendue, avec l'explication affichée si elle n'est pas respectée. */
  forme?: { motif: RegExp; regle: string };
  saisie?: "email" | "tel";
};
export type ChampPaie = ChampNombre | ChampTexte;

const taux = (colonne: string, libelle: string): ChampNombre => ({ colonne, libelle, type: "nombre", unite: "%", min: 0, max: 100 });
const euros = (colonne: string, libelle: string, unite = "€ / mois"): ChampNombre => ({ colonne, libelle, type: "nombre", unite, min: 0, max: 9999.99 });

/**
 * Tous les réglages modifiables, par bloc d'affichage (les paliers d'ancienneté ont leur propre éditeur). Le formulaire,
 * les contrôles, l'enregistrement et le journal en découlent : ajouter une colonne = ajouter une ligne ici.
 */
export const GROUPES_PAIE: { cle: string; titre: string; aide?: string; champs: ChampPaie[] }[] = [
  {
    cle: "convention",
    titre: "Convention collective",
    champs: [
      { colonne: "code_idcc", libelle: "Code IDCC", type: "texte", max: 4, forme: { motif: /^\d{1,4}$/, regle: "1 à 4 chiffres" } },
      { colonne: "libelle_idcc", libelle: "Libellé", type: "texte", max: 240 },
    ],
  },
  {
    cle: "cotisations",
    titre: "Cotisations forfaitaires",
    aide: "Un seul taux global appliqué au brut, pour la simulation.",
    champs: [taux("taux_cotisations_salariales", "Cotisations salariales"), taux("taux_cotisations_patronales", "Cotisations patronales")],
  },
  {
    cle: "avantages",
    titre: "Titres restaurant et transport",
    champs: [
      euros("tr_valeur_faciale", "Valeur d'un titre restaurant", "€ / titre"),
      taux("tr_part_employeur_pct", "Part employeur du titre"),
      euros("indemnite_transport_mensuelle", "Indemnité de transport"),
    ],
  },
  {
    cle: "mutuelle",
    titre: "Mutuelle",
    aide: "Part salariale. Les options et la famille s'ajoutent au régime standard.",
    champs: [
      euros("mutuelle_standard", "Standard"),
      euros("mutuelle_option_1", "Supplément option 1"),
      euros("mutuelle_option_2", "Supplément option 2"),
      euros("mutuelle_famille_sup", "Supplément famille"),
    ],
  },
  {
    cle: "prevoyance",
    titre: "Prévoyance",
    aide: "Part salariale, selon la formule du salarié.",
    champs: [euros("prevoyance_standard", "Standard"), euros("prevoyance_avance", "Avancée")],
  },
  {
    cle: "absences",
    titre: "Absences",
    aide: "Retenue = salaire de base ÷ base mensuelle × jours d'absence non rémunérée.",
    champs: [{ colonne: "base_jours_absence", libelle: "Base mensuelle", type: "nombre", unite: "jours", min: 1, max: 31 }],
  },
  {
    cle: "dsn",
    titre: "Paramètres DSN pédagogiques",
    aide: "Repris dans le fichier d'essai. Aucune déclaration n'est transmise aux organismes.",
    champs: [
      { colonne: "dsn_code_urssaf", libelle: "Code URSSAF", type: "texte", max: 3, forme: { motif: /^\d{3}$/, regle: "3 chiffres" } },
      { colonne: "dsn_ctp_deplafonne", libelle: "CTP déplafonné", type: "texte", max: 3, forme: { motif: /^\d{3}$/, regle: "3 chiffres" } },
      { colonne: "dsn_ctp_plafonne", libelle: "CTP plafonné", type: "texte", max: 3, forme: { motif: /^\d{3}$/, regle: "3 chiffres" } },
      { colonne: "dsn_jour_echeance", libelle: "Jour d'échéance", type: "nombre", unite: "du mois", min: 1, max: 31, entier: true },
      { colonne: "dsn_contact_nom", libelle: "Nom du contact", type: "texte", max: 120, facultatif: true },
      {
        colonne: "dsn_contact_email",
        libelle: "E-mail du contact",
        type: "texte",
        max: 160,
        facultatif: true,
        forme: { motif: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, regle: "une adresse e-mail complète" },
        saisie: "email",
      },
      {
        colonne: "dsn_contact_telephone",
        libelle: "Téléphone du contact",
        type: "texte",
        max: 20,
        facultatif: true,
        forme: { motif: /^\+?[\d .]{6,}$/, regle: "des chiffres, 6 au moins" },
        saisie: "tel",
      },
    ],
  },
];
export const CHAMPS_PAIE: ChampPaie[] = GROUPES_PAIE.flatMap((g) => g.champs);

/** Valeur d'un réglage : nombre, texte, ou null pour un texte facultatif vide. */
export type ValeurPaie = string | number | null;
export type ParametresPaie = { valeurs: Record<string, ValeurPaie>; paliers: PalierAnciennete[] };

export const MAX_PALIERS = 10;
const auPlusDeuxDecimales = (n: number) => Math.abs(Math.round(n * 100) - n * 100) < 1e-6;

/** Contrôle une saisie ; renvoie la valeur à enregistrer ou l'erreur à afficher. */
export function lireValeurPaie(c: ChampPaie, saisie: string): { valeur: ValeurPaie } | { erreur: string } {
  const s = saisie.trim().replace(/\s+/g, " ");
  if (c.type === "texte") {
    if (s === "") return c.facultatif ? { valeur: null } : { erreur: `${c.libelle} : champ obligatoire.` };
    if (s.length > c.max) return { erreur: `${c.libelle} : ${c.max} caractères au plus.` };
    if (c.forme && !c.forme.motif.test(s)) return { erreur: `${c.libelle} : saisissez ${c.forme.regle}.` };
    return { valeur: s };
  }
  const n = s === "" ? NaN : Number(s.replace(",", "."));
  if (!Number.isFinite(n) || n < c.min || n > c.max) return { erreur: `${c.libelle} : nombre compris entre ${c.min} et ${c.max}.` };
  if (c.entier ? !Number.isInteger(n) : !auPlusDeuxDecimales(n)) return { erreur: `${c.libelle} : ${c.entier ? "nombre entier" : "2 décimales au plus"}.` };
  return { valeur: n };
}

/** Contrôle les paliers d'ancienneté et les range par nombre d'années. */
export function lirePaliers(annees: string[], taux: string[]): { paliers: PalierAnciennete[] } | { erreur: string } {
  if (annees.length !== taux.length || annees.length > MAX_PALIERS) return { erreur: `Prime d'ancienneté : ${MAX_PALIERS} paliers au plus.` };
  const paliers: PalierAnciennete[] = [];
  for (const [i, a] of annees.entries()) {
    const n = a.trim() === "" ? NaN : Number(a);
    const t = taux[i].trim() === "" ? NaN : Number(taux[i].replace(",", "."));
    if (!Number.isInteger(n) || n < 1 || n > 60) return { erreur: "Prime d'ancienneté : chaque palier commence entre 1 et 60 ans, en années entières." };
    if (!Number.isFinite(t) || t < 0 || t > 100 || !auPlusDeuxDecimales(t)) return { erreur: "Prime d'ancienneté : chaque taux est compris entre 0 et 100 %, avec 2 décimales au plus." };
    if (paliers.some((p) => p.annees === n)) return { erreur: `Prime d'ancienneté : deux paliers commencent à ${n} ans.` };
    paliers.push({ annees: n, taux: t });
  }
  return { paliers: paliers.sort((x, y) => x.annees - y.annees) };
}
