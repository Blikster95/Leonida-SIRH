/**
 * Éligibilité des motifs de demande selon le profil du collaborateur (table centrale `public.collaborateurs`
 * et compteur CET). Fonctions pures, partagées par la page (modale « Nouvelle demande »), les favoris et
 * la Server Action `creerDemande`, qui recontrôle tout côté serveur.
 */
import { TYPES_DEMANDE, type TypeDemande } from "./types";

/**
 * Données de la table centrale utiles au filtrage : `type_contrat`, `date_anciennete` (date d'ancienneté ADP), solde CET réel
 * droits RTT / JDR (cycle de travail à RTT ou forfait jours, ou reliquat ; false en temps plein 35h)
 * et `forfaitJours` (cycle de travail actuel de type forfait jours : `gta_cycles_travail.est_forfait_jours`).
 */
export type ProfilEligibilite = {
  typeContrat: string;
  dateAnciennete: string;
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
export const estStagiaire = (p: ProfilEligibilite) => /stage|stagiaire/.test(normaliser(p.typeContrat));

/** Motifs incompatibles avec le statut de stagiaire (pas de RTT, de CET, de bilan ni d'heures supplémentaires). */
const INTERDITS_STAGIAIRE: readonly TypeDemande[] = ["RTT", "CET", "BILAN_COMPETENCES", "HEURES_SUP"];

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
export const aujourdhuiParis = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

/**
 * Règles par ordre de priorité : cycle sans RTT / JDR (masqué), contrat (masqué), heures supplémentaires en forfait jours (grisé),
 * ancienneté (grisé, ou masqué pour un stagiaire), solde CET (grisé).
 */
export function eligibilite(t: TypeDemande, p: ProfilEligibilite, aujourdhui: string): Eligibilite {
  const stagiaire = estStagiaire(p);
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
