/**
 * Éligibilité des motifs de demande selon le profil du collaborateur (table centrale `public.collaborateurs`
 * et compteur CET). Fonctions pures, partagées par la page (modale « Nouvelle demande »), les favoris et
 * la Server Action `creerDemande`, qui recontrôle tout côté serveur.
 */
import { CATEGORIES, MOTIF_PAR_DEFAUT, natureDe, TYPES_DEMANDE, type Nature, type TypeDemande } from "./types";
import { aujourdhuiParis } from "@/core/outils";

/**
 * Données de la table centrale utiles au filtrage : `type_contrat`, `date_anciennete` (date d'ancienneté ADP), solde CET réel
 * droits RTT / JDR (cycle de travail à RTT ou forfait jours, ou reliquat ; false en temps plein 35h)
 * et `forfaitJours` (cycle de travail actuel de type forfait jours : `gta_cycles_travail.est_forfait_jours`).
 */
export type ProfilEligibilite = {
  typeContrat: string;
  dateAnciennete: string;
  /** Aucune demande ne peut commencer avant (`controlerSaisie`). */
  dateEmbauche: string;
  soldeCet: number;
  droitsRepos: boolean;
  forfaitJours: boolean;
};

/** ACTIF : sélectionnable ; DESACTIVE : affiché grisé avec sa raison ; MASQUE : absent de la liste. */
export type Eligibilite = { etat: "ACTIF" } | { etat: "DESACTIVE"; raison: string } | { etat: "MASQUE" };
export type Eligibilites = Record<TypeDemande, Eligibilite>;

/** Comparaison sans casse ni accents (« Apprentissage », « professionnalisation », « Stagiaire »…). */
const normaliser = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export const estAlternant = (p: ProfilEligibilite) => /alternance|apprentissage|professionnalisation/.test(normaliser(p.typeContrat));
export const estStagiaire = (p: Pick<ProfilEligibilite, "typeContrat">) => /stage|stagiaire/.test(normaliser(p.typeContrat));
/** Prestataire indépendant (hors salariat) : « Freelance », « Prestataire », « Indépendant ». */
export const estFreelance = (p: Pick<ProfilEligibilite, "typeContrat">) =>
  /freelance|prestataire|independant/.test(normaliser(p.typeContrat));
/**
 * Stagiaires et freelances : suivi uniquement déclaratif, sans congés payés légaux, RTT ni récupération
 * d'heures supplémentaires (jauges masquées, motifs correspondants grisés).
 */
export const sansCompteursCpRtt = (p: Pick<ProfilEligibilite, "typeContrat">) =>
  estFreelance(p) || estStagiaire(p);
export const RAISON_FREELANCE = "Non applicable aux freelances";
export const RAISON_STAGIAIRE = "Non ouvert aux stagiaires";

/**
 * Freelances (indépendants, hors salariat) : compteurs et congés propres aux salariés (CP, RTT, CET, récupération,
 * repos compensateurs, événements familiaux, arrêt de travail, absences rémunérées ou non, formation et bilan,
 * congé sabbatique) et heures supplémentaires. Restent ouverts : télétravail et engagements civiques.
 */
const GRISES_FREELANCE: readonly TypeDemande[] = [
  "CP",
  "RTT",
  "CET",
  "RECUPERATION",
  "REPOS_COMPENSATEUR",
  "RCE",
  "MARIAGE_SALARIE",
  "MARIAGE_FAMILLE",
  "DECES_FAMILLE",
  "ENFANT_MALADE",
  "PROCHE_AIDANT",
  "ACCORD_HANDICAP",
  "FORMATION_PAYEE",
  "BILAN_COMPETENCES",
  "MALADIE",
  "ABSENCE_REMUNEREE",
  "ABSENCE_NON_REMUNEREE",
  "CONGE_SABBATIQUE",
  "HEURES_SUP",
];

/** Stagiaires : ni congés payés légaux, ni RTT, ni récupération ou repos compensateur, ni heures supplémentaires. */
const GRISES_STAGIAIRE: readonly TypeDemande[] = ["CP", "RTT", "RECUPERATION", "REPOS_COMPENSATEUR", "RCE", "HEURES_SUP"];

/** Motifs incompatibles avec le statut de stagiaire, non proposés (pas de CET ni de bilan de compétences). */
const INTERDITS_STAGIAIRE: readonly TypeDemande[] = ["CET", "BILAN_COMPETENCES"];

/** Motifs soumis à 12 mois d'ancienneté (date d'ancienneté ADP). */
const ANCIENNETE_REQUISE: readonly TypeDemande[] = ["BILAN_COMPETENCES", "PROCHE_AIDANT", "CONGE_SABBATIQUE"];

export const RAISON_ANCIENNETE = "Requiert 1 an d'ancienneté";
export const RAISON_CET = "Solde CET à 0 j";
/** Forfait jours : le temps de travail se décompte en jours, sans régime d'heures supplémentaires. */
export const RAISON_FORFAIT_JOURS = "Les salariés en forfait jours ne sont pas soumis au régime des heures supplémentaires";

/** Au moins 12 mois révolus depuis la date d'ancienneté (« AAAA-MM-JJ »), à la date `aujourdhui` (même format). */
export function aUnAnAnciennete(dateAnciennete: string, aujourdhui: string): boolean {
  const [a, m, j] = dateAnciennete.split("-").map(Number);
  if (!a || !m || !j) return false;
  // 29 février : l'anniversaire tombe le 1er mars d'une année non bissextile.
  const anniversaire = new Date(Date.UTC(a + 1, m - 1, j)).toISOString().slice(0, 10);
  return aujourdhui >= anniversaire;
}

/** Date du jour à Paris (« AAAA-MM-JJ »), référence du calcul d'ancienneté. */

/**
 * Règles par ordre de priorité : motifs salariés des freelances et compteurs des stagiaires (grisés),
 * cycle sans RTT / JDR (masqué), contrat (masqué), heures supplémentaires en forfait jours (grisé),
 * ancienneté (grisé, ou masqué pour un stagiaire), solde CET (grisé).
 */
export function eligibilite(t: TypeDemande, p: ProfilEligibilite, aujourdhui: string): Eligibilite {
  // Posé seulement par la sortie du salarié (module Parcours).
  if (t === "PREAVIS") return { etat: "MASQUE" };
  const stagiaire = estStagiaire(p);
  // Freelances (hors salariat) et stagiaires (convention de stage) : motifs grisés, avec la raison.
  if (estFreelance(p) && GRISES_FREELANCE.includes(t)) return { etat: "DESACTIVE", raison: RAISON_FREELANCE };
  if (stagiaire && GRISES_STAGIAIRE.includes(t)) return { etat: "DESACTIVE", raison: RAISON_STAGIAIRE };
  // Temps plein 35h : ni RTT ni JDR, le motif n'est pas proposé.
  if (t === "RTT" && !p.droitsRepos) return { etat: "MASQUE" };
  if (t === "CONTRAT_ECOLE" && !estAlternant(p)) return { etat: "MASQUE" };
  if (stagiaire && INTERDITS_STAGIAIRE.includes(t)) return { etat: "MASQUE" };
  // Forfait jours : motif affiché grisé, avec l'explication, plutôt que masqué.
  if (t === "HEURES_SUP" && p.forfaitJours) return { etat: "DESACTIVE", raison: RAISON_FORFAIT_JOURS };
  if (ANCIENNETE_REQUISE.includes(t) && !aUnAnAnciennete(p.dateAnciennete, aujourdhui))
    return stagiaire ? { etat: "MASQUE" } : { etat: "DESACTIVE", raison: RAISON_ANCIENNETE };
  if (t === "CET" && p.soldeCet <= 0) return { etat: "DESACTIVE", raison: RAISON_CET };
  return { etat: "ACTIF" };
}

export function eligibilites(p: ProfilEligibilite, aujourdhui = aujourdhuiParis()): Eligibilites {
  return Object.fromEntries(TYPES_DEMANDE.map((t) => [t, eligibilite(t, p, aujourdhui)])) as Eligibilites;
}

export const estActif = (e: Eligibilites, t: TypeDemande) => e[t].etat === "ACTIF";

/**
 * Ouverture de la modale « Nouvelle demande » : le motif par défaut de chaque nature s'il est actif, sinon le premier
 * motif actif de cette nature ; nature de départ « Absence » (CP), ou celle du premier motif actif si CP ne l'est
 * pas (ex. Télétravail pour un freelance ou un stagiaire).
 */
export function motifsInitiaux(e: Eligibilites): { nature: Nature; parNature: Record<Nature, TypeDemande> } {
  const ordre = CATEGORIES.flatMap((c) => c.types);
  const premierActif = (n?: Nature) => ordre.find((t) => estActif(e, t) && (!n || natureDe(t) === n));
  const choisir = (n: Nature) => (estActif(e, MOTIF_PAR_DEFAUT[n]) ? MOTIF_PAR_DEFAUT[n] : (premierActif(n) ?? MOTIF_PAR_DEFAUT[n]));
  const parNature = { PRESENCE: choisir("PRESENCE"), ABSENCE: choisir("ABSENCE") };
  const premier = premierActif();
  const nature = estActif(e, MOTIF_PAR_DEFAUT.ABSENCE) || !premier ? "ABSENCE" : natureDe(premier);
  return { nature, parNature };
}

/** Message d'erreur serveur pour un motif non éligible (null s'il l'est). */
export function erreurEligibilite(e: Eligibilite, libelle: string): string | null {
  if (e.etat === "MASQUE") return `Le motif « ${libelle} » n'est pas ouvert à votre type de contrat.`;
  // La raison du forfait jours est déjà une phrase complète : elle est renvoyée telle quelle.
  if (e.etat === "DESACTIVE" && e.raison === RAISON_FORFAIT_JOURS) return `${e.raison}.`;
  if (e.etat === "DESACTIVE") return `Le motif « ${libelle} » est indisponible (${e.raison}).`;
  return null;
}

/** Favoris d'un collaborateur qui n'a encore rien épinglé : « Contrat école » remplace RTT pour un alternant. */
export function favorisParDefaut(p: ProfilEligibilite, aujourdhui = aujourdhuiParis()): TypeDemande[] {
  const base: TypeDemande[] = estAlternant(p)
    ? ["TELETRAVAIL", "CP", "CONTRAT_ECOLE"]
    : estStagiaire(p)
      ? ["TELETRAVAIL", "CP", "RECUPERATION"]
      : ["TELETRAVAIL", "CP", "RTT"];
  return base.filter((t) => eligibilite(t, p, aujourdhui).etat === "ACTIF");
}
