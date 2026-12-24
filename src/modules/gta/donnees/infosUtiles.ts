import { NOTE_HYPOTHESES, VIGILANCE_IDCC } from "./idcc1513";
import type { TypeDemande } from "./types";

/*
 * Contenu du guide « Infos utiles » (serveur et navigateur) : rubriques de règles RH sur le temps de travail.
 * Texte seul, sans donnée personnelle : la recherche et l'affichage se font entièrement côté navigateur.
 */

export type LienLegifrance = { label: string; url: string };

/** Règle affichée dans une rubrique : intitulé, chiffre clé facultatif (badge), explication et article officiel. */
export type Point = { libelle: string; valeur?: string; detail: string; lienLegifrance?: LienLegifrance };

/** Article dont l'identifiant Légifrance est vérifié : lien direct. */
const article = (numero: string, id: string): LienLegifrance => ({
  label: `Art. ${numero}`,
  url: `https://www.legifrance.gouv.fr/codes/article_lc/${id}`,
});
/** Article dont l'identifiant n'est pas vérifié : recherche officielle par numéro d'article, jamais un identifiant supposé. */
const recherche = (numero: string, code = "Code du travail"): LienLegifrance => ({
  label: `Art. ${numero}${code === "Code du travail" ? "" : ` (${code})`}`,
  url: `https://www.legifrance.gouv.fr/search/code?tab_selection=code&query=${encodeURIComponent(`${numero} ${code}`)}`,
});
const CET = article("L3151-2", "LEGIARTI000033022629");

/** Ligne du tableau récapitulatif des absences : le justificatif se lit sur le motif (`justificatifPour`). */
export type LigneAbsence = { famille: string; motif: string; types: TypeDemande[]; duree: string };

export type CleRubrique = "duree" | "repos" | "regimes" | "compteurs" | "absences" | "arret" | "alertes" | "echanges" | "convention";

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
        lienLegifrance: recherche("L3121-27"),
      },
      {
        libelle: "Durée maximale quotidienne",
        valeur: "10 h / jour",
        detail: "Sauf dérogation (accord collectif, autorisation de l'inspection du travail ou urgence).",
        lienLegifrance: recherche("L3121-18"),
      },
      {
        libelle: "Durée maximale sur une semaine isolée",
        valeur: "48 h",
        detail: "Plafond absolu sur une même semaine civile.",
        lienLegifrance: recherche("L3121-20"),
      },
      {
        libelle: "Durée maximale moyenne",
        valeur: "44 h",
        detail: "En moyenne sur une période de 12 semaines consécutives.",
        lienLegifrance: recherche("L3121-22"),
      },
    ],
  },
  {
    cle: "repos",
    titre: "Temps de repos et pauses obligatoires",
    resume: "Repos minimal entre deux journées, repos hebdomadaire et pauses.",
    motsCles: "repos quotidien hebdomadaire dimanche pause amplitude coupure ininterrompu continu poste équipe production",
    points: [
      {
        libelle: "Repos quotidien",
        valeur: "11 h consécutives",
        detail: "Minimum entre la fin d'une journée de travail et le début de la suivante.",
        lienLegifrance: recherche("L3131-1"),
      },
      {
        libelle: "Repos hebdomadaire",
        valeur: "35 h consécutives",
        detail: "24 h de repos hebdomadaire + 11 h de repos quotidien, en principe le dimanche.",
        lienLegifrance: recherche("L3132-2"),
      },
      {
        libelle: "Pause minimale",
        valeur: "20 min dès 6 h",
        detail: "Au moins 20 minutes consécutives dès que le travail quotidien atteint 6 heures. Un accord collectif peut prévoir davantage.",
        lienLegifrance: recherche("L3121-16"),
      },
      {
        libelle: "Horaire ininterrompu (travail posté)",
        detail:
          "La pause reste due même sans coupure déjeuner. Elle compte comme temps de travail si le salarié reste à la disposition de l'employeur ; " +
          "sinon, son paiement dépend de la convention ou de l'accord applicable. Les pauses ne changent pas le décompte des absences en jours ouvrés.",
        lienLegifrance: recherche("L3121-2"),
      },
    ],
  },
  {
    cle: "regimes",
    titre: "Régimes particuliers selon le statut",
    resume: "Forfaits, alternants, stagiaires, cadres dirigeants et prestataires.",
    motsCles:
      "forfait jours heures cadre alternance apprentissage stage stagiaire gratification convention statut déconnexion L3111-2 freelance prestataire indépendant",
    points: [
      {
        libelle: "Forfait heures et forfait jours",
        valeur: "218 jours / an",
        detail:
          "Décompte en jours travaillés (plafond légal de 218 jours par an). Autonomie dans l'organisation de l'emploi du temps, dans le respect des plages fixes de joignabilité et de réunion d'équipe, et du droit à la déconnexion.",
        lienLegifrance: recherche("L3121-64"),
      },
      {
        libelle: "Alternants",
        valeur: "35 h / semaine",
        detail:
          "Les périodes de formation à l'école ou au CFA sont du temps de travail effectif, intégré dans la durée hebdomadaire de 35 heures.",
        lienLegifrance: recherche("L6222-24"),
      },
      {
        libelle: "Stagiaires",
        valeur: "Gratification > 2 mois",
        detail:
          "Soumis aux durées maximales et aux règles de repos des salariés, sans heures supplémentaires. Gratification obligatoire au-delà de 2 mois de présence (soit plus de 44 jours ou plus de 308 heures sur l'année d'enseignement). Les stagiaires n'acquièrent pas de congés payés légaux : leurs autorisations d'absence sont prévues par la convention de stage.",
        lienLegifrance: recherche("L124-6", "Code de l'éducation"),
      },
      {
        libelle: "Cadres dirigeants",
        valeur: "Art. L3111-2",
        detail:
          "Exclus de la réglementation sur la durée du travail, les heures supplémentaires et les repos obligatoires (article L3111-2 du Code du travail).",
        lienLegifrance: article("L3111-2", "LEGIARTI000006902439"),
      },
      {
        libelle: "Prestataires / Freelances",
        valeur: "Hors salariat",
        detail:
          "Travailleurs indépendants, hors salariat : ils n'acquièrent ni congés payés, ni RTT, ni heures supplémentaires. Leur suivi dans la GTA est uniquement déclaratif.",
      },
    ],
  },
  {
    cle: "compteurs",
    titre: "Acquisition et prise des compteurs (CP, RTT, CET)",
    resume: "Comment se constituent et se posent vos congés payés, RTT et jours épargnés.",
    motsCles:
      "congés payés vacances acquisition solde compte épargne temps jours ouvrables ouvrés JDR jours de repos forfait péremption date limite validité perdu expiration 31 décembre transfert transférer CET épargne 1 clic 5e semaine plafond",
    points: [
      {
        libelle: "Congés payés (CP)",
        valeur: "2,5 j ouvrables / mois",
        detail:
          "Soit 2,08 jours ouvrés par mois. Le congé principal se prend entre le 1er mai et le 31 octobre, avec au moins 12 jours ouvrables consécutifs.",
        lienLegifrance: article("L3141-3", "LEGIARTI000033020826"),
      },
      {
        libelle: "RTT",
        valeur: "Journée ou ½ journée",
        detail:
          "Jours de repos acquis en compensation d'une durée collective supérieure à 35 h (par exemple 39 h), posables à la journée ou à la demi-journée.",
      },
      {
        libelle: "Date limite d'utilisation des RTT",
        valeur: "Année civile, jusqu'au 31/12",
        detail:
          "Les RTT sont acquis et utilisables du 1er janvier au 31 décembre de l'année en cours. Sauf placement sur le CET, les jours non posés au 31 décembre sont perdus.",
      },
      {
        libelle: "Jours de repos (JDR, forfait jours)",
        valeur: "Jusqu'au 31/12",
        detail:
          "Les JDR sont recalculés chaque année civile : jours calendaires − week-ends − jours fériés tombant un jour ouvré − 25 congés payés ouvrés − forfait annuel (ex. 218 j, temps plein), au prorata en cas d'entrée ou de changement de cycle en cours d'année. " +
          "Ils sont utilisables jusqu'au 31 décembre de l'année en cours. Sauf transfert vers le CET, les jours non posés à cette date sont définitivement perdus.",
        lienLegifrance: recherche("L3121-64"),
      },
      {
        libelle: "Compte épargne-temps (CET)",
        valeur: "Congé rémunéré",
        detail:
          "Permet d'épargner des jours de repos non pris (CP au-delà de 24 jours ouvrables, RTT, repos compensateurs) pour les utiliser plus tard sous forme de congé rémunéré.",
        lienLegifrance: CET,
      },
      {
        libelle: "Alimenter son CET en 1 clic",
        valeur: "10 j / an au plus",
        detail:
          "Bouton « Transférer vers mon CET » de la carte CET (« Mes compteurs »), ouvert après 1 an d'ancienneté, hors stagiaires et freelances. " +
          "Le transfert prend d'abord 100 % de vos RTT (cycle 39h) ou JDR (forfait jours) restants, y compris un reliquat RTT d'un ancien cycle, " +
          "puis la 5e semaine de CP : la part au-delà de 20 jours ouvrés conservés, 5 j au plus par année civile (art. L. 3151-2 du Code du travail). " +
          "Le total est plafonné à 10 j transférés par année civile, arrondi à la demi-journée inférieure, et les demandes en attente sont déduites. " +
          "1 j transféré = 1 j crédité au CET ; une modale récapitule le calcul avant confirmation et le détail vous est envoyé dans « Mes échanges ».",
        lienLegifrance: CET,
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
        famille: "Arrêts & Divers",
        motif: "Congé pathologique",
        types: ["MALADIE"],
        duree: "Aucune ancienneté requise, sur prescription médicale",
      },
      {
        famille: "Arrêts & Divers",
        motif: "Congé sabbatique (1 an d'ancienneté requis)",
        types: ["CONGE_SABBATIQUE"],
        duree: "6 à 11 mois, sans décompte CP ni RTT",
      },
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
    motsCles: "maladie arrêt médecin avis volet employeur 48 heures cerfa accident congés payés acquisition report loi CCN convention",
    points: [
      {
        libelle: "Délai d'envoi",
        valeur: "48 h",
        detail: "Le volet employeur de l'avis d'arrêt de travail doit être déposé sous 48 heures.",
        lienLegifrance: recherche("L1226-1"),
      },
      {
        libelle: "Congés acquis pendant un arrêt maladie",
        valeur: "2 j ouvrables / mois",
        detail:
          "Pour un arrêt non professionnel, dans la limite de 24 jours ouvrables par période de référence. Un accident du travail ou une maladie " +
          "professionnelle ouvre droit à 2,5 jours ouvrables par mois. La loi s'applique même si une ancienne clause conventionnelle l'exclut ; " +
          "une clause plus favorable reste applicable.",
        lienLegifrance: recherche("L3141-5-1"),
      },
      {
        libelle: "Report des congés non pris",
        valeur: "15 mois",
        detail:
          "Les congés qui n'ont pas pu être pris à cause de l'arrêt sont reportés pendant 15 mois. Après la reprise, l'employeur informe le salarié " +
          "de ses droits. La GTA ne calcule ni ces droits ni ce report : les RH régularisent le solde.",
        lienLegifrance: recherche("L3141-19-1"),
      },
    ],
    etapes: [
      "Prévenez votre manager dès le premier jour d'absence.",
      "Ouvrez « Nouvelle demande > Absence > Arrêt de travail » dans votre Espace Utilisateur.",
      "Joignez obligatoirement le volet employeur de l'avis d'arrêt de travail (PDF, JPG ou PNG), sous 48 heures.",
    ],
  },
  {
    cle: "alertes",
    titre: "Circuit de validation et alertes automatiques",
    resume: "Les actions qui déclenchent une notification dans la barre d'alertes du haut.",
    motsCles:
      "notification alerte pastille cloche orange vert rouge validation refus manager demande dépôt régularisation solde arrêt justificatif rejeté manquant",
    points: [
      {
        libelle: "Dépôt d'une demande",
        valeur: "Orange → manager",
        detail:
          "Dès qu'un collaborateur dépose une demande d'absence ou de congé, son manager reçoit une alerte orange pour la traiter dans l'Espace Expert. Sans manager en poste, ce sont les RH qui la reçoivent.",
      },
      {
        libelle: "Validation, refus ou régularisation de solde",
        valeur: "Vert → collaborateur",
        detail:
          "Le collaborateur reçoit une alerte verte lorsque sa demande est validée ou refusée, ou lorsqu'un de ses soldes (CP, RTT / JDR, récupération) est régularisé.",
      },
      {
        libelle: "Arrêt de travail ou justificatif",
        valeur: "Rouge",
        detail:
          "Une alerte rouge signale un arrêt de travail déclaré, ou un justificatif rejeté ou manquant à fournir sans attendre.",
      },
      {
        libelle: "Lecture des alertes",
        detail:
          "Les pastilles du haut comptent les alertes non lues par couleur. Un clic ouvre le message complet dans « Mes échanges » et le marque comme lu.",
      },
    ],
  },
  {
    cle: "echanges",
    titre: "Quand utiliser « Mes échanges »",
    resume: "La messagerie interne pour tout ce qui ne passe pas par un changement de statut automatique.",
    motsCles: "messagerie message mail écrire contacter question RH report amiable précision contexte manager",
    points: [
      {
        libelle: "Précision contextuelle",
        detail:
          "Pour apporter un complément d'information sur une demande (contexte, organisation de l'équipe, pièce complémentaire), écrivez dans « Mes échanges ».",
      },
      {
        libelle: "Demande de report à l'amiable",
        detail:
          "Pour proposer ou négocier le décalage d'un congé avec votre manager avant tout dépôt ou annulation, utilisez « Mes échanges ».",
      },
      {
        libelle: "Question RH",
        detail:
          "Toute question RH qui ne correspond pas à un changement de statut automatique (dépôt, validation, refus, régularisation) passe par la messagerie interne.",
      },
    ],
  },
  {
    cle: "convention",
    titre: "Convention collective : repères IDCC 1513",
    resume: "Périmètre à confirmer, code NAF, transport externalisé et hypothèses pour la simulation Paie.",
    motsCles: "CCN NAF 1089Z brochure 3247 eaux boissons bière agroalimentaire site production transport externalisé rattachement nuit dimanche férié paie",
    points: [
      { libelle: "Périmètre", valeur: "Brochure 3247", detail: VIGILANCE_IDCC },
      {
        libelle: "Code NAF et convention",
        valeur: "NAF 1089Z",
        detail:
          "Ce code désigne la fabrication d'autres produits alimentaires. Il ne correspond pas aux activités visées par l'IDCC 1513 et n'a " +
          "qu'une valeur indicative : la convention applicable est à confirmer par les RH.",
      },
      {
        libelle: "Production et transport externalisé",
        detail:
          "Les salariés d'un transporteur externe relèvent de la convention de leur propre employeur. Pour un salarié Leonida, le rattachement se " +
          "vérifie auprès des RH.",
      },
      {
        libelle: "Hypothèses de simulation",
        valeur: "Volumes seuls",
        detail: `Heures de nuit (non suivies dans la GTA), dimanche ou férié occasionnel et option repos compensateur. ${NOTE_HYPOTHESES}`,
      },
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

export const textePoint = (p: Point) => `${p.libelle} ${p.valeur ?? ""} ${p.detail} ${p.lienLegifrance?.label ?? ""}`;
export const texteLigne = (l: LigneAbsence) => `${l.famille} ${l.motif} ${l.duree}`;
export const texteRubrique = (r: Rubrique) =>
  [r.titre, r.resume, r.motsCles ?? "", ...r.points.map(textePoint), ...(r.etapes ?? []), ...(r.tableau ?? []).map(texteLigne)].join(" ");
