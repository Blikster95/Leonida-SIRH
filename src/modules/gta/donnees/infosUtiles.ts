import type { TypeDemande } from "./types";

/*
 * Contenu du guide « Infos utiles » (serveur et navigateur) : rubriques de règles RH sur le temps de travail.
 * Texte seul, sans donnée personnelle : la recherche et l'affichage se font entièrement côté navigateur.
 */

/** Règle affichée dans une rubrique : intitulé, chiffre clé facultatif (badge) et explication. */
export type Point = { libelle: string; valeur?: string; detail: string };

/** Ligne du tableau récapitulatif des absences : le justificatif se lit sur le motif (`justificatifPour`). */
export type LigneAbsence = { famille: string; motif: string; types: TypeDemande[]; duree: string };

export type CleRubrique = "duree" | "repos" | "regimes" | "compteurs" | "absences" | "arret";

export type Rubrique = {
  cle: CleRubrique;
  titre: string;
  resume: string;
  points: Point[];
  /** Étapes numérotées (procédure). */
  etapes?: string[];
  /** Tableau des absences (rubrique « absences »). */
  tableau?: LigneAbsence[];
  /** Mots-clés supplémentaires pour la recherche (synonymes, sigles). */
  motsCles?: string;
};

export const RUBRIQUES: Rubrique[] = [
  {
    cle: "duree",
    titre: "Durée du travail et plafonds légaux",
    resume: "Durée légale hebdomadaire et durées maximales à ne pas dépasser.",
    motsCles: "heures horaires temps de travail maximum plafond semaine mois journée",
    points: [
      {
        libelle: "Durée légale",
        valeur: "35 h / semaine",
        detail: "Soit 151,67 heures par mois. Au-delà, les heures effectuées sont des heures supplémentaires.",
      },
      {
        libelle: "Durée maximale quotidienne",
        valeur: "10 h / jour",
        detail: "Sauf dérogation (accord collectif, autorisation de l'inspection du travail ou urgence).",
      },
      {
        libelle: "Durée maximale sur une semaine isolée",
        valeur: "48 h",
        detail: "Plafond absolu sur une même semaine civile.",
      },
      {
        libelle: "Durée maximale moyenne",
        valeur: "44 h",
        detail: "En moyenne sur une période de 12 semaines consécutives.",
      },
    ],
  },
  {
    cle: "repos",
    titre: "Temps de repos obligatoires",
    resume: "Repos minimal entre deux journées et repos hebdomadaire.",
    motsCles: "repos quotidien hebdomadaire dimanche pause amplitude",
    points: [
      {
        libelle: "Repos quotidien",
        valeur: "11 h consécutives",
        detail: "Minimum entre la fin d'une journée de travail et le début de la suivante.",
      },
      {
        libelle: "Repos hebdomadaire",
        valeur: "35 h consécutives",
        detail: "24 h de repos hebdomadaire + 11 h de repos quotidien, en principe le dimanche.",
      },
    ],
  },
  {
    cle: "regimes",
    titre: "Régimes particuliers selon le statut",
    resume: "Forfaits, alternants, stagiaires et cadres dirigeants.",
    motsCles: "forfait jours heures cadre alternance apprentissage stage stagiaire statut déconnexion L3111-2",
    points: [
      {
        libelle: "Forfait heures et forfait jours",
        valeur: "218 jours / an",
        detail:
          "Décompte en jours travaillés (plafond légal de 218 jours par an). Autonomie dans l'organisation de l'emploi du temps, dans le respect des plages fixes de joignabilité et de réunion d'équipe, et du droit à la déconnexion.",
      },
      {
        libelle: "Alternants",
        valeur: "35 h / semaine",
        detail:
          "Les périodes de formation à l'école ou au CFA sont du temps de travail effectif, intégré dans la durée hebdomadaire de 35 heures.",
      },
      {
        libelle: "Stagiaires",
        valeur: "Gratification > 2 mois",
        detail:
          "Soumis aux durées maximales et aux règles de repos des salariés, sans heures supplémentaires. Gratification obligatoire au-delà de 2 mois de présence.",
      },
      {
        libelle: "Cadres dirigeants",
        valeur: "Art. L3111-2",
        detail:
          "Exclus de la réglementation sur la durée du travail, les heures supplémentaires et les repos obligatoires (article L3111-2 du Code du travail).",
      },
    ],
  },
  {
    cle: "compteurs",
    titre: "Acquisition et prise des compteurs (CP, RTT, CET)",
    resume: "Comment se constituent et se posent vos congés payés, RTT et jours épargnés.",
    motsCles: "congés payés vacances acquisition solde compte épargne temps jours ouvrables ouvrés",
    points: [
      {
        libelle: "Congés payés (CP)",
        valeur: "2,5 j ouvrables / mois",
        detail:
          "Soit 2,08 jours ouvrés par mois. Le congé principal se prend entre le 1er mai et le 31 octobre, avec au moins 12 jours ouvrables consécutifs.",
      },
      {
        libelle: "RTT",
        valeur: "Journée ou ½ journée",
        detail:
          "Jours de repos acquis en compensation d'une durée collective supérieure à 35 h (par exemple 39 h), posables à la journée ou à la demi-journée.",
      },
      {
        libelle: "Compte épargne-temps (CET)",
        valeur: "Congé rémunéré",
        detail:
          "Permet d'épargner des jours de repos non pris (CP au-delà de 24 jours ouvrables, RTT, repos compensateurs) pour les utiliser plus tard sous forme de congé rémunéré.",
      },
    ],
  },
  {
    cle: "absences",
    titre: "Guide récapitulatif des absences et justificatifs",
    resume: "Principales familles d'absences de Leonida, durée de référence et justificatif attendu.",
    motsCles: "justificatif pièce jointe motif famille mariage décès enfant malade formation alternance garde nationale pompier",
    points: [],
    tableau: [
      { famille: "Compteurs & Repos", motif: "Congés payés (CP)", types: ["CP"], duree: "Selon le solde acquis (30 j ouvrables / an)" },
      { famille: "Compteurs & Repos", motif: "RTT", types: ["RTT"], duree: "Selon le solde acquis" },
      { famille: "Compteurs & Repos", motif: "Congé CET", types: ["CET"], duree: "Selon les jours épargnés" },
      {
        famille: "Compteurs & Repos",
        motif: "Récupération, repos compensateur, RCE",
        types: ["RECUPERATION", "REPOS_COMPENSATEUR", "RCE"],
        duree: "Selon les heures acquises",
      },
      { famille: "Événements familiaux", motif: "Mariage ou PACS du salarié", types: ["MARIAGE_SALARIE"], duree: "4 jours" },
      { famille: "Événements familiaux", motif: "Mariage d'un enfant", types: ["MARIAGE_FAMILLE"], duree: "1 jour" },
      {
        famille: "Événements familiaux",
        motif: "Décès d'un membre de la famille",
        types: ["DECES_FAMILLE"],
        duree: "2 à 3 jours selon le lien de parenté (davantage pour un enfant)",
      },
      {
        famille: "Événements familiaux",
        motif: "Enfant malade",
        types: ["ENFANT_MALADE"],
        duree: "3 jours / an (5 jours si enfant de moins d'un an ou 3 enfants et plus)",
      },
      { famille: "Événements familiaux", motif: "Proche aidant", types: ["PROCHE_AIDANT"], duree: "Jusqu'à 3 mois, renouvelable" },
      { famille: "Formation & Alternance", motif: "Contrat école (alternants)", types: ["CONTRAT_ECOLE"], duree: "Selon le calendrier de l'école / du CFA" },
      { famille: "Formation & Alternance", motif: "Formation payée", types: ["FORMATION_PAYEE"], duree: "Durée de l'action de formation" },
      { famille: "Formation & Alternance", motif: "Bilan de compétences", types: ["BILAN_COMPETENCES"], duree: "24 heures maximum" },
      { famille: "Arrêts & Divers", motif: "Arrêt de travail", types: ["MALADIE"], duree: "Durée prescrite sur l'avis d'arrêt" },
      {
        famille: "Engagements civiques",
        motif: "Garde nationale (payée ou non)",
        types: ["GARDE_NATIONALE_PAYEE", "GARDE_NATIONALE_NON_PAYEE"],
        duree: "Durée de la convocation",
      },
      { famille: "Engagements civiques", motif: "Formation pompier volontaire", types: ["FORMATION_POMPIER"], duree: "Durée de la formation" },
      {
        famille: "Arrêts & Divers",
        motif: "Absence rémunérée, congé sans solde",
        types: ["ABSENCE_REMUNEREE", "ABSENCE_NON_REMUNEREE"],
        duree: "Selon accord du manager",
      },
    ],
  },
  {
    cle: "arret",
    titre: "Procédure en cas d'arrêt de travail",
    resume: "Les bons réflexes dès le premier jour d'absence.",
    motsCles: "maladie arrêt médecin avis volet employeur 48 heures cerfa accident",
    points: [
      {
        libelle: "Délai d'envoi",
        valeur: "48 h",
        detail: "Le volet employeur de l'avis d'arrêt de travail doit être déposé sous 48 heures.",
      },
    ],
    etapes: [
      "Prévenez votre manager dès le premier jour d'absence.",
      "Ouvrez « Nouvelle demande > Absence > Arrêt de travail » dans votre Espace Utilisateur.",
      "Joignez obligatoirement le volet employeur de l'avis d'arrêt de travail (PDF, JPG ou PNG), sous 48 heures.",
    ],
  },
];

/** Texte sans casse ni accents, pour la recherche par mot-clé. */
export const normaliser = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** Tous les mots de la saisie doivent figurer dans le texte (ordre libre). */
export const correspond = (texte: string, recherche: string) => {
  const t = normaliser(texte);
  return normaliser(recherche)
    .split(/\s+/)
    .filter(Boolean)
    .every((mot) => t.includes(mot));
};

export const textePoint = (p: Point) => `${p.libelle} ${p.valeur ?? ""} ${p.detail}`;
export const texteLigne = (l: LigneAbsence) => `${l.famille} ${l.motif} ${l.duree}`;
export const texteRubrique = (r: Rubrique) =>
  [r.titre, r.resume, r.motsCles ?? "", ...r.points.map(textePoint), ...(r.etapes ?? []), ...(r.tableau ?? []).map(texteLigne)].join(" ");
