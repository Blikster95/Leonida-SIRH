/*
 * Fiches d'utilisation de la Formation : source unique de la « Visite guidée » (champs `visite` et `annonce`) et de la base de
 * connaissances du futur assistant. Texte seul, sans import ni donnée personnelle : lisible par un script comme par le navigateur.
 * Miroir lisible : docs/FICHES_UTILISATION_FORMATION.md.
 */

export type RoleFiche = "COLLABORATEUR" | "MANAGER" | "RH_ADMIN";
export const LIBELLES_ROLE: Record<RoleFiche, string> = { COLLABORATEUR: "Collaborateur", MANAGER: "Manager", RH_ADMIN: "RH / Admin" };

/**
 * Droits réels du module, recalculés par le serveur (`lireAcces`) : ils ne dépendent pas du seul profil. `manager` : profil Manager ou
 * au moins un collaborateur direct présent ; les autres viennent de l'équipe formation (et des services lecteurs du budget).
 */
export type DroitFiche = "manager" | "gestion" | "parametrage" | "budget" | "enveloppes" | "expert";
export const LIBELLES_DROIT: Record<DroitFiche, string> = {
  manager: "encadrer au moins un salarié",
  gestion: "équipe formation (responsable ou gestionnaire)",
  parametrage: "équipe formation (responsable, gestionnaire ou paramétrage)",
  budget: "équipe formation (tous rôles) ou service autorisé à lire le budget",
  enveloppes: "équipe formation (responsable ou paramétrage)",
  expert: "expertise validée sur au moins une compétence",
};

/** `cible` : attribut `data-tour` du bloc montré. `droits` : l'un d'eux suffit ; absent : même accès que la fiche. */
export type EtapeVisite = { cible: string; titre: string; texte: string; droits?: DroitFiche[] };

export type FicheUtilisation = {
  /** Identifiant stable, aussi utilisé comme nom d'écran par la visite. */
  id: string;
  module: "Formation";
  /** Libellé exact dans l'interface ; null : fiche générale du module. */
  onglet: string | null;
  chemin: string;
  /**
   * Adresse que la visite peut ouvrir ; null : écran jamais ouvert par la visite. C'est le cas des écrans dont l'affichage est tracé
   * au journal des consultations (données d'autres salariés) et des écrans propres à un élément (fiche, saisie).
   */
  adresse: string | null;
  /**
   * Profils qui peuvent y accéder. Quand `droits` est renseigné, il décide seul (l'un d'eux suffit), quel que soit le profil : un
   * membre de l'équipe formation peut être Collaborateur, et un RH / Admin hors de cette équipe n'a pas accès à la gestion.
   */
  rolesAutorises: RoleFiche[];
  droits?: DroitFiche[];
  objectif: string;
  prerequis: string[];
  etapesProcess: { titre: string; etapes: string[] }[];
  reglesEtBlocages: string[];
  actionsDisponibles: { libelle: string; effet: string }[];
  questionsFrequentes: { question: string; reponse: string }[];
  sourceDonnees: string[];
  droitsAcces: { profil: string; acces: string }[];
  motsCles: string[];
  /** Étapes affichées sur l'écran lui-même. */
  visite: EtapeVisite[];
  /** Écran jamais ouvert par la visite : étape qui le présente depuis l'écran `sur`, en montrant son bouton. */
  annonce?: EtapeVisite & { sur: string };
};

const TOUS: RoleFiche[] = ["COLLABORATEUR", "MANAGER", "RH_ADMIN"];
const PILOTES: DroitFiche[] = ["manager", "gestion", "parametrage"];
const RELANCER = "Pour le détail, ouvrez cet écran puis relancez la visite.";

export const FICHES_FORMATION: FicheUtilisation[] = [
  {
    id: "formation",
    module: "Formation",
    onglet: null,
    chemin: "Menu latéral > Formation",
    adresse: null,
    rolesAutorises: TOUS,
    objectif: "Se former et piloter la formation : catalogue, besoins, suivi, budget, compétences et modules e-learning internes.",
    prerequis: ["Être présent dans l'entreprise : CDI, CDD, alternant, stagiaire ou freelance.", "Pour gérer le catalogue ou valider côté RH : appartenir à l'équipe formation. Le profil RH / Admin seul ne suffit pas."],
    etapesProcess: [
      {
        titre: "Suivre une formation, de la demande à la clôture",
        etapes: [
          "Le salarié demande à s'inscrire depuis la fiche d'une formation, ou son manager exprime un besoin.",
          "Le manager direct valide, puis l'équipe formation valide avec le coût par participant.",
          "L'équipe formation planifie la formation sur une session ou des dates.",
          "La formation est suivie, puis passée à « Terminé » avec la présence et les justificatifs.",
        ],
      },
    ],
    reglesEtBlocages: [
      "Les onglets affichés dépendent des droits, relus par le serveur à chaque page : un onglet non autorisé saisi dans l'adresse renvoie au catalogue.",
      "Personne ne valide une demande, un besoin, une note ou une proposition qui le concerne.",
      "Les coûts ne sont jamais montrés aux collaborateurs.",
      "La consultation des formations, besoins ou notes d'un autre salarié est tracée : une ligne par salarié et par période de 30 minutes.",
      "Aucun bouton n'enregistre automatiquement : une saisie non envoyée est perdue si vous changez d'onglet.",
      "Avant son embauche, un futur salarié ne figure dans aucune équipe ni aucune liste de la Formation : il ne peut pas être bénéficiaire d'un besoin.",
      "Les données de formation d'un salarié sont gardées pendant son contrat, puis 3 ans après sa sortie. Elles sont ensuite effacées avec son dossier : notes, besoins, demandes et attestations.",
    ],
    actionsDisponibles: [
      { libelle: "Onglets du module", effet: "Changent de rubrique. Un nombre indique les éléments qui attendent une action de votre part." },
      { libelle: "Visite guidée", effet: "Présente les écrans en lecture seule. Avec une saisie en cours, ou sur un écran tracé, elle reste sur l'écran affiché." },
    ],
    questionsFrequentes: [
      { question: "Pourquoi je ne vois pas les onglets Besoins, Budget ou Gestion ?", reponse: "Besoins est réservé aux managers et à l'équipe formation, Budget aux managers et aux services autorisés, Gestion à l'équipe formation. Vos propres besoins sont dans « Mes formations »." },
      { question: "Que signifie le nombre affiché sur un onglet ?", reponse: "Le nombre d'éléments à traiter par vous : besoins, notes de compétences ou propositions à valider." },
      { question: "La visite guidée modifie-t-elle quelque chose ?", reponse: "Non. Elle ne fait que montrer les écrans. Elle n'ouvre pas les écrans dont la consultation est tracée : elle montre seulement leur bouton." },
      { question: "Comment obtenir une copie de mes données de formation ?", reponse: "Cliquez sur votre nom, puis « Mes données personnelles » : la copie PDF ou JSON contient vos demandes, souhaits, besoins, formations suivies, notes et propositions, sans les coûts. Vos attestations se téléchargent dans « Mes formations »." },
    ],
    sourceDonnees: ["Table centrale des salariés (collaborateurs)", "Équipe formation (formation_equipe)", "Paramètres du module (formation_parametres)"],
    droitsAcces: [
      { profil: "Collaborateur", acces: "Catalogue, Mes demandes, Mes formations, Compétences (les siennes) et Propositions e-learning." },
      { profil: "Manager, ou salarié qui encadre au moins une personne", acces: "En plus : Besoins, Budget de ses équipes, Mon équipe, et les compétences de ses collaborateurs directs." },
      { profil: "Équipe formation : responsable et gestionnaires", acces: "En plus : validation RH, pilotage, budget de toutes les équipes, référentiel et Gestion." },
      { profil: "Équipe formation : paramétrage", acces: "Listes paramétrables, référentiel, notes de tous les salariés et enveloppes budgétaires." },
      { profil: "Équipe formation : budget, et services lecteurs du budget", acces: "Lecture et export du budget de toutes les équipes, sans accès à Gestion." },
    ],
    motsCles: ["formation", "onglets", "équipe formation", "droits", "circuit de validation", "visite guidée", "RGPD", "mes données"],
    visite: [{ cible: "formation-onglets", titre: "Les rubriques de la Formation", texte: "Vous voyez uniquement les onglets ouverts à votre profil. Un nombre à côté d'un onglet signale des éléments que vous devez traiter." }],
  },
  {
    id: "formation-catalogue",
    module: "Formation",
    onglet: "Catalogue",
    chemin: "Formation > Catalogue",
    adresse: "/formation",
    rolesAutorises: TOUS,
    objectif: "Trouver une formation parmi celles qui sont publiées.",
    prerequis: ["Aucun : ouvert à tous les salariés présents."],
    etapesProcess: [
      { titre: "Trouver une formation", etapes: ["Saisissez un titre, un thème, une compétence ou un organisme, puis cliquez sur « Rechercher ».", "Au besoin, ouvrez « Filtres », choisissez vos critères, puis cliquez sur « Appliquer les filtres ».", "Triez les résultats, ou passez de « Cartes » à « Liste ».", "Cliquez sur le titre d'une formation pour ouvrir sa fiche."] },
      { titre: "Repartir d'une liste complète", etapes: ["Cliquez sur « Réinitialiser », affiché dès qu'une recherche ou un filtre est actif."] },
    ],
    reglesEtBlocages: [
      "Seules les formations publiées et ouvertes à votre profil apparaissent.",
      "Les filtres se cumulent. Aucun résultat : élargissez la recherche ou réinitialisez.",
      "Vos derniers filtres sont mémorisés dans ce navigateur et repris à votre retour au catalogue.",
      "Une formation e-learning n'a pas de session : elle affiche « Accès libre ».",
    ],
    actionsDisponibles: [
      { libelle: "Rechercher", effet: "Cherche dans le titre, le thème, les compétences et l'organisme." },
      { libelle: "Appliquer les filtres", effet: "Filtre par thème, modalité, origine, certification, durée, famille, compétence ou session ouverte." },
      { libelle: "Réinitialiser", effet: "Retire tous les filtres et efface leur mémorisation." },
      { libelle: "Trier", effet: "Classe par nom, durée ou prochaine session." },
      { libelle: "Cartes / Liste", effet: "Change la présentation, sans changer les résultats." },
    ],
    questionsFrequentes: [
      { question: "Pourquoi une formation n'apparaît-elle plus ?", reponse: "Elle a pu être suspendue ou archivée, ou un filtre mémorisé la masque : cliquez sur « Réinitialiser »." },
      { question: "Où retrouver les formations qui m'intéressent ?", reponse: "Ajoutez-les à vos souhaits depuis leur fiche : elles sont ensuite dans « Mes demandes »." },
    ],
    sourceDonnees: ["Formations et sessions (formation_formations, formation_sessions)", "Listes paramétrables (formation_listes)", "Référentiel (formation_competences)"],
    droitsAcces: [{ profil: "Tous les salariés", acces: "Consultation des formations publiées, sans aucun coût pour les collaborateurs." }],
    motsCles: ["catalogue", "recherche", "filtre", "tri", "e-learning", "certifiante", "session ouverte"],
    visite: [
      { cible: "formation-catalogue-recherche", titre: "Chercher une formation", texte: "Tapez un titre, un thème, une compétence ou un organisme. « Filtres » affine par modalité, durée, certification ou session ouverte." },
      { cible: "formation-catalogue-tri", titre: "Trier et changer d'affichage", texte: "Classez par nom, durée ou prochaine session, en cartes ou en liste. Vos filtres sont repris à votre prochaine visite." },
      { cible: "formation-catalogue-resultats", titre: "Ouvrir une fiche", texte: "Cliquez sur un titre pour lire les objectifs, voir les sessions, demander à vous inscrire ou ajouter la formation à vos souhaits." },
    ],
  },
  {
    id: "formation-fiche",
    module: "Formation",
    onglet: "Catalogue > fiche d'une formation",
    chemin: "Formation > Catalogue > titre d'une formation",
    adresse: null,
    rolesAutorises: TOUS,
    objectif: "Lire le détail d'une formation et demander à s'y inscrire.",
    prerequis: ["La formation doit être publiée pour accepter une demande."],
    etapesProcess: [
      { titre: "Demander à s'inscrire", etapes: ["Dans « Sessions », repérez une date ouverte.", "Au besoin, ouvrez « Ajouter un commentaire (facultatif) » et précisez votre contexte.", "Cliquez sur « Demander à m’inscrire ».", "Suivez la réponse dans « Mes demandes »."] },
      { titre: "Demander une formation sans date convenable", etapes: ["Allez au bloc « Aucune date ne vous convient ? » ou « Exprimer un besoin ».", "Cliquez sur « Demander à m’inscrire » : la demande part sans session."] },
      { titre: "Suivre un module interne", etapes: ["Dans « Contenu du module », ouvrez chaque support.", "Une fois tous les supports ouverts, un module qui vous est affecté passe à « Terminé »."] },
    ],
    reglesEtBlocages: [
      "Une session complète, terminée, annulée ou dont les inscriptions sont closes n'accepte pas de demande.",
      "Une seule demande en cours par formation et par session.",
      "Une formation suspendue ou archivée reste lisible depuis votre historique, mais n'accepte plus de demande.",
      "Le lien de connexion d'une session à distance n'apparaît qu'après votre demande.",
      "Votre demande devient un besoin, validé par votre manager puis par l'équipe formation.",
    ],
    actionsDisponibles: [
      { libelle: "Demander à m’inscrire", effet: "Transmet la demande à votre manager et à l'équipe formation. Ne réserve pas la place." },
      { libelle: "Ajouter à mes souhaits", effet: "Garde la formation dans « Mes demandes ». N'envoie rien à personne." },
      { libelle: "Partager le lien", effet: "Copie l'adresse de la fiche, à coller dans un message." },
      { libelle: "Gérer cette formation", effet: "Ouvre la fiche dans « Gestion ». Équipe formation seulement." },
    ],
    questionsFrequentes: [
      { question: "Ma demande vaut-elle inscription ?", reponse: "Non. Elle doit être validée par votre manager puis par l'équipe formation, qui planifie ensuite la formation." },
      { question: "Pourquoi le bouton de demande est-il absent ?", reponse: "La session est complète, close ou annulée, la formation n'est plus publiée, ou vous avez déjà une demande en cours." },
      { question: "Où voir le coût ?", reponse: "Il n'est affiché qu'à l'équipe formation, aux services lecteurs du budget et, selon le réglage, aux managers." },
    ],
    sourceDonnees: ["Formations, sessions et supports (formation_formations, formation_sessions, formation_supports)", "Demandes et souhaits du salarié (formation_demandes_inscription, formation_souhaits)"],
    droitsAcces: [
      { profil: "Tous les salariés", acces: "Lecture de la fiche, demande d'inscription et souhait pour soi-même." },
      { profil: "Équipe formation", acces: "En plus : coût par participant et lien vers la gestion de la formation." },
    ],
    motsCles: ["fiche formation", "inscription", "session", "places restantes", "souhait", "supports", "partager"],
    visite: [
      { cible: "formation-fiche-entete", titre: "L'essentiel de la formation", texte: "Durée, langue, organisme et modalité. « Ajouter à mes souhaits » la met de côté ; « Partager le lien » copie son adresse." },
      { cible: "formation-fiche-contenu", titre: "Objectifs et compétences", texte: "Description, public, prérequis et compétences visées. Les supports d'un module interne s'ouvrent ici." },
      { cible: "formation-fiche-sessions", titre: "Demander à s'inscrire", texte: "Choisissez une session ouverte, ou envoyez une demande sans date. Votre manager puis l'équipe formation la valident." },
    ],
  },
  {
    id: "formation-demandes",
    module: "Formation",
    onglet: "Mes demandes",
    chemin: "Formation > Mes demandes",
    adresse: "/formation?onglet=demandes",
    rolesAutorises: TOUS,
    objectif: "Suivre ses demandes d'inscription et retrouver ses souhaits.",
    prerequis: ["Avoir envoyé une demande ou ajouté un souhait depuis la fiche d'une formation."],
    etapesProcess: [{ titre: "Annuler une demande", etapes: ["Repérez la demande au statut « Transmise ».", "Cliquez sur « Annuler la demande », puis confirmez."] }],
    reglesEtBlocages: ["Une demande ne peut être annulée que tant qu'elle est « Transmise ».", "Un souhait n'est pas une demande : personne n'en est averti."],
    actionsDisponibles: [
      { libelle: "Annuler la demande", effet: "Retire la demande après confirmation. Absent dès qu'elle a été traitée." },
      { libelle: "Titre d'une formation", effet: "Ouvre sa fiche." },
    ],
    questionsFrequentes: [
      { question: "Comment retirer un souhait ?", reponse: "Ouvrez la fiche de la formation et cliquez sur « Dans mes souhaits »." },
      { question: "Qui traite ma demande ?", reponse: "Votre manager direct, puis l'équipe formation. Sans manager direct, l'équipe formation la traite seule." },
    ],
    sourceDonnees: ["Demandes d'inscription (formation_demandes_inscription)", "Souhaits (formation_souhaits)"],
    droitsAcces: [{ profil: "Tous les salariés", acces: "Ses propres demandes et souhaits uniquement." }],
    motsCles: ["mes demandes", "inscription", "souhaits", "annuler", "transmise"],
    visite: [
      { cible: "formation-demandes-liste", titre: "Vos demandes d'inscription", texte: "Chaque demande affiche son statut. Vous pouvez l'annuler tant qu'elle est « Transmise »." },
      { cible: "formation-demandes-souhaits", titre: "Vos souhaits", texte: "Les formations mises de côté depuis leur fiche. Un souhait n'est transmis à personne." },
    ],
  },
  {
    id: "formation-besoins-nouveau",
    module: "Formation",
    onglet: "Besoins > Nouveau besoin",
    chemin: "Formation > Besoins > Nouveau besoin",
    adresse: "/formation?onglet=besoins&vue=nouveau",
    rolesAutorises: TOUS,
    droits: ["manager", "gestion"],
    objectif: "Exprimer un besoin de formation pour un ou plusieurs salariés.",
    prerequis: ["Encadrer au moins un salarié, ou appartenir à l'équipe formation (responsable ou gestionnaire)."],
    etapesProcess: [
      {
        titre: "Exprimer un besoin",
        etapes: [
          "Cochez les bénéficiaires.",
          "Choisissez une formation du catalogue, et une session si elle convient, ou saisissez un intitulé libre.",
          "Précisez la compétence visée, le motif, la priorité et la période souhaitée.",
          "Rédigez la justification.",
          "Cliquez sur « Soumettre », ou sur « Enregistrer en brouillon » pour terminer plus tard.",
        ],
      },
    ],
    reglesEtBlocages: [
      "Au moins un bénéficiaire, et une formation du catalogue ou un intitulé.",
      "Justification d'au moins 10 caractères pour soumettre.",
      "Tous les bénéficiaires d'un même besoin doivent avoir le même manager direct : sinon, créez un besoin par équipe.",
      "Un manager qui déclare un besoin pour ses collaborateurs directs vaut première validation. Pour lui-même, c'est son propre manager qui valide.",
      "Quitter l'écran sans enregistrer efface la saisie.",
    ],
    actionsDisponibles: [
      { libelle: "Soumettre", effet: "Envoie le besoin dans le circuit de validation et prévient le valideur." },
      { libelle: "Enregistrer en brouillon", effet: "Garde le besoin sans l'envoyer. Il reste modifiable par son auteur." },
    ],
    questionsFrequentes: [
      { question: "Le coût est-il obligatoire ?", reponse: "Pas à la saisie. L'équipe formation doit le renseigner pour sa validation." },
      { question: "Puis-je demander une formation absente du catalogue ?", reponse: "Oui : laissez la formation du catalogue vide et saisissez un intitulé libre." },
    ],
    sourceDonnees: ["Besoins et bénéficiaires (formation_besoins, formation_besoins_beneficiaires)", "Catalogue et référentiel de compétences", "Table centrale des salariés (collaborateurs)"],
    droitsAcces: [
      { profil: "Manager", acces: "Saisie pour lui-même et ses collaborateurs directs." },
      { profil: "Équipe formation (responsable, gestionnaire)", acces: "Saisie pour tous les salariés." },
      { profil: "Collaborateur", acces: "Aucun accès : il passe par « Demander à m’inscrire » sur une fiche du catalogue." },
    ],
    motsCles: ["besoin", "nouveau besoin", "bénéficiaires", "justification", "brouillon", "soumettre"],
    visite: [
      { cible: "formation-besoins-vues", titre: "Les besoins de formation", texte: "Un besoin est validé par le manager direct, puis par l'équipe formation. Ces rubriques les répartissent selon votre rôle." },
      { cible: "formation-besoins-formulaire", titre: "Exprimer un besoin", texte: "Choisissez les bénéficiaires et la formation, puis justifiez la demande. « Enregistrer en brouillon » garde la saisie sans l'envoyer." },
    ],
  },
  {
    id: "formation-besoins-mes",
    module: "Formation",
    onglet: "Besoins > Mes besoins",
    chemin: "Formation > Besoins > Mes besoins ; pour un collaborateur, la même liste est dans « Mes formations »",
    adresse: null,
    rolesAutorises: TOUS,
    objectif: "Suivre les besoins de formation qui vous concernent.",
    prerequis: ["Avoir demandé une inscription, ou être bénéficiaire d'un besoin."],
    etapesProcess: [{ titre: "Suivre un besoin", etapes: ["Filtrez par statut si la liste est longue.", "Cliquez sur l'intitulé pour lire le circuit, les commentaires et l'historique."] }],
    reglesEtBlocages: ["Aucun coût n'est affiché dans cette liste.", "Seul l'auteur modifie un besoin, et seulement au statut « Brouillon » ou « À compléter »."],
    actionsDisponibles: [
      { libelle: "Excel, CSV", effet: "Téléchargent la liste avec le filtre affiché. L'export est tracé." },
      { libelle: "Filtres par statut", effet: "Limitent la liste au statut choisi." },
    ],
    questionsFrequentes: [{ question: "Pourquoi un besoin que je n'ai pas saisi apparaît-il ?", reponse: "Votre manager ou l'équipe formation l'a exprimé pour vous." }],
    sourceDonnees: ["Besoins et bénéficiaires (formation_besoins, formation_besoins_beneficiaires)"],
    droitsAcces: [{ profil: "Tous les salariés", acces: "Les besoins qui les concernent." }],
    motsCles: ["mes besoins", "statut", "à compléter", "export"],
    visite: [
      { cible: "formation-besoins-vues", titre: "Les besoins de formation", texte: "Un besoin est validé par le manager direct, puis par l'équipe formation. Ces rubriques les répartissent selon votre rôle." },
      { cible: "formation-besoins-statuts", titre: "Filtrer par statut", texte: "Affichez par exemple les seuls besoins à compléter ou acceptés." },
      { cible: "formation-besoins-liste", titre: "Vos besoins", texte: "Cliquez sur un intitulé pour lire les décisions, les commentaires et l'historique." },
    ],
    annonce: { sur: "formation-besoins-nouveau", cible: "formation-besoins-mes", titre: "Mes besoins", texte: `Les besoins dont vous êtes bénéficiaire ou auteur, avec leur statut. ${RELANCER}` },
  },
  {
    id: "formation-besoins-equipe",
    module: "Formation",
    onglet: "Besoins > Mon équipe",
    chemin: "Formation > Besoins > Mon équipe",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["manager"],
    objectif: "Suivre les besoins de formation de vos collaborateurs directs.",
    prerequis: ["Encadrer au moins un salarié présent."],
    etapesProcess: [{ titre: "Retrouver un besoin de l'équipe", etapes: ["Choisissez un statut.", "Au besoin, réglez service, priorité, source, compétence ou dates, puis cliquez sur « Filtrer ».", "Cliquez sur l'intitulé pour ouvrir la fiche."] }],
    reglesEtBlocages: ["Seuls vos collaborateurs directs apparaissent, pas ceux de vos managers.", "L'ouverture de cette liste est tracée au journal des consultations.", "Les coûts dépendent du réglage du module pour les managers."],
    actionsDisponibles: [
      { libelle: "Filtrer", effet: "Applique les critères choisis." },
      { libelle: "Réinitialiser", effet: "Retire les filtres." },
      { libelle: "Excel, CSV", effet: "Téléchargent la vue filtrée. L'export est tracé." },
    ],
    questionsFrequentes: [{ question: "Où valider les besoins de mon équipe ?", reponse: "Dans « À valider », ou depuis la fiche du besoin." }],
    sourceDonnees: ["Besoins et bénéficiaires (formation_besoins, formation_besoins_beneficiaires)", "Table centrale des salariés (collaborateurs)"],
    droitsAcces: [{ profil: "Manager", acces: "Besoins de ses collaborateurs directs." }],
    motsCles: ["besoins équipe", "manager", "filtres", "export"],
    visite: [
      { cible: "formation-besoins-statuts", titre: "Filtrer par statut", texte: "Affichez par exemple les seuls besoins soumis ou acceptés de votre équipe." },
      { cible: "formation-besoins-exports", titre: "Exporter la liste", texte: "Le fichier reprend les filtres affichés. Chaque export est tracé." },
      { cible: "formation-besoins-liste", titre: "Les besoins de votre équipe", texte: "Cliquez sur un intitulé pour lire le détail du besoin et, s'il vous attend, le valider." },
    ],
    annonce: { sur: "formation-besoins-nouveau", cible: "formation-besoins-equipe", titre: "Besoins de mon équipe", texte: `Les besoins de vos collaborateurs directs, avec filtres et exports. ${RELANCER}` },
  },
  {
    id: "formation-besoins-avalider",
    module: "Formation",
    onglet: "Besoins > À valider",
    chemin: "Formation > Besoins > À valider",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["manager", "gestion"],
    objectif: "Traiter les besoins qui attendent votre validation.",
    prerequis: ["Être le manager direct des bénéficiaires, ou membre de l'équipe formation (responsable ou gestionnaire)."],
    etapesProcess: [
      { titre: "Valider en tant que manager", etapes: ["Cliquez sur l'intitulé du besoin.", "Lisez la justification.", "Cliquez sur « Valider », « Demander un complément » ou « Refuser »."] },
      { titre: "Valider côté RH", etapes: ["Ouvrez le besoin validé par le manager.", "Saisissez le coût par participant (0 pour un module interne).", "Si l'enveloppe dépasse 100 %, cochez la dérogation et motivez-la, ou cochez « Hors enveloppe ».", "Cliquez sur « Valider (RH) et planifier »."] },
    ],
    reglesEtBlocages: [
      "Commentaire d'au moins 5 caractères pour refuser ou demander un complément.",
      "Un besoin qui vous concerne n'est jamais validable par vous.",
      "Validation RH impossible sans coût par participant.",
      "Au-delà de 100 % de l'enveloppe, une dérogation motivée ou « Hors enveloppe » est exigée, selon le réglage.",
    ],
    actionsDisponibles: [
      { libelle: "Valider", effet: "Étape manager : transmet le besoin à l'équipe formation." },
      { libelle: "Valider (RH) et planifier", effet: "Accepte le besoin et crée une ligne « À planifier » par bénéficiaire dans « Suivi »." },
      { libelle: "Demander un complément", effet: "Renvoie le besoin à son auteur, qui peut le modifier." },
      { libelle: "Refuser", effet: "Clôt le besoin et informe son auteur." },
    ],
    questionsFrequentes: [
      { question: "Pourquoi l'onglet Besoins s'ouvre-t-il ici ?", reponse: "Parce qu'au moins un besoin attend votre validation. Sinon, il s'ouvre sur « Mes besoins »." },
      { question: "Que se passe-t-il si le salarié n'a pas de manager direct ?", reponse: "L'équipe formation valide seule." },
    ],
    sourceDonnees: ["Besoins (formation_besoins)", "Enveloppes budgétaires (formation_budgets)"],
    droitsAcces: [
      { profil: "Manager", acces: "Première validation des besoins de ses collaborateurs directs." },
      { profil: "Équipe formation (responsable, gestionnaire)", acces: "Validation RH, après celle du manager." },
    ],
    motsCles: ["à valider", "validation", "refus", "complément", "dérogation", "hors enveloppe"],
    visite: [
      { cible: "formation-besoins-vues", titre: "Les besoins de formation", texte: "Un besoin est validé par le manager direct, puis par l'équipe formation. Ces rubriques les répartissent selon votre rôle." },
      { cible: "formation-besoins-a-valider", titre: "Ce qui attend votre validation", texte: "Ouvrez un besoin pour le valider, demander un complément ou le refuser. Un commentaire est exigé dans ces deux derniers cas." },
    ],
    annonce: { sur: "formation-besoins-nouveau", cible: "formation-besoins-avalider", titre: "À valider", texte: `Les besoins qui attendent votre décision ; leur nombre est affiché sur le bouton. ${RELANCER}` },
  },
  {
    id: "formation-besoins-tous",
    module: "Formation",
    onglet: "Besoins > Tous les besoins",
    chemin: "Formation > Besoins > Tous les besoins",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["gestion"],
    objectif: "Suivre et exporter les besoins de formation de toute l'entreprise.",
    prerequis: ["Appartenir à l'équipe formation (responsable ou gestionnaire)."],
    etapesProcess: [{ titre: "Exporter une sélection de besoins", etapes: ["Choisissez un statut et réglez les filtres.", "Cliquez sur « Filtrer » et vérifiez la liste.", "Cliquez sur « Excel » ou « CSV »."] }],
    reglesEtBlocages: ["L'ouverture de cette liste est tracée au journal des consultations.", "L'export reprend exactement les filtres affichés."],
    actionsDisponibles: [
      { libelle: "Filtrer", effet: "Combine service, manager, priorité, source, compétence et dates de soumission." },
      { libelle: "Excel, CSV", effet: "Téléchargent la vue filtrée. L'export est tracé." },
    ],
    questionsFrequentes: [{ question: "Comment voir les seules demandes d'inscription ?", reponse: "Filtrez par source : une demande du catalogue a sa propre source." }],
    sourceDonnees: ["Besoins et bénéficiaires (formation_besoins, formation_besoins_beneficiaires)", "Table centrale des salariés (collaborateurs)"],
    droitsAcces: [{ profil: "Équipe formation (responsable, gestionnaire)", acces: "Tous les besoins, avec les coûts." }],
    motsCles: ["tous les besoins", "filtres", "manager", "service", "export"],
    visite: [
      { cible: "formation-besoins-statuts", titre: "Filtrer par statut", texte: "Un clic limite la liste au statut choisi. Les autres filtres sont conservés." },
      { cible: "formation-besoins-exports", titre: "Exporter la liste", texte: "Le fichier reprend les filtres affichés. Chaque export est tracé." },
      { cible: "formation-besoins-liste", titre: "Tous les besoins", texte: "Service, manager, priorité, source, compétence et dates se combinent. Cliquez sur un intitulé pour ouvrir le besoin." },
    ],
    annonce: { sur: "formation-besoins-nouveau", cible: "formation-besoins-tous", titre: "Tous les besoins", texte: `Les besoins de toute l'entreprise, avec filtres et exports. ${RELANCER}` },
  },
  {
    id: "formation-besoin",
    module: "Formation",
    onglet: "Besoins > fiche d'un besoin",
    chemin: "Formation > Besoins > intitulé d'un besoin",
    adresse: null,
    rolesAutorises: TOUS,
    objectif: "Lire un besoin, le compléter ou décider de sa suite.",
    prerequis: ["Être bénéficiaire, auteur, valideur ou membre de l'équipe formation."],
    etapesProcess: [
      { titre: "Répondre à une demande de complément", etapes: ["Lisez le commentaire du manager ou des RH.", "Cliquez sur « Modifier / compléter ».", "Corrigez la saisie, puis cliquez sur « Soumettre »."] },
      { titre: "Annuler un besoin", etapes: ["Cliquez sur « Annuler le besoin », puis confirmez."] },
    ],
    reglesEtBlocages: [
      "Modifiable par son auteur seul, au statut « Brouillon » ou « À compléter ».",
      "Un besoin né d'une demande d'inscription ne se modifie pas.",
      "Un besoin accepté ou refusé ne peut plus être annulé ici.",
      "La fiche d'un besoin hors de votre périmètre affiche « Besoin introuvable ou hors de votre périmètre ».",
    ],
    actionsDisponibles: [
      { libelle: "Modifier / compléter", effet: "Ouvre le formulaire du besoin. Rien n'est enregistré avant « Soumettre » ou « Enregistrer en brouillon »." },
      { libelle: "Annuler le besoin", effet: "Annule le besoin, après confirmation. Auteur seulement." },
      { libelle: "Voir la planification", effet: "Ouvre « Suivi », une fois le besoin accepté." },
    ],
    questionsFrequentes: [{ question: "Qui doit valider mon besoin ?", reponse: "La ligne « Circuit de validation » nomme le manager, suivi des RH." }],
    sourceDonnees: ["Besoin et bénéficiaires (formation_besoins, formation_besoins_beneficiaires)", "Historique (formation_historique)"],
    droitsAcces: [
      { profil: "Collaborateur", acces: "Besoins qui le concernent, sans coût." },
      { profil: "Manager", acces: "Besoins de ses collaborateurs directs, et validation." },
      { profil: "Équipe formation", acces: "Tous les besoins, et validation RH." },
    ],
    motsCles: ["fiche besoin", "circuit de validation", "complément", "annuler", "historique"],
    visite: [
      { cible: "formation-besoin-fiche", titre: "Le détail du besoin", texte: "Bénéficiaires, circuit de validation, justification et commentaires. Son auteur peut le compléter ou l'annuler selon son statut." },
      { cible: "formation-besoin-decision", titre: "Votre décision", texte: "Validez, demandez un complément ou refusez. Un commentaire est exigé dans ces deux derniers cas." },
      { cible: "formation-historique", titre: "L'historique", texte: "Chaque action est datée et signée, avec l'ancienne et la nouvelle valeur." },
    ],
  },
  {
    id: "formation-suivi-mes",
    module: "Formation",
    onglet: "Suivi > Mes formations",
    chemin: "Formation > Suivi > Mes formations ; onglet nommé « Mes formations » pour un collaborateur",
    adresse: "/formation?onglet=suivi&vue=mes",
    rolesAutorises: TOUS,
    objectif: "Suivre ses besoins, ses formations à venir et son historique.",
    prerequis: ["Avoir un besoin accepté pour voir une formation planifiée."],
    etapesProcess: [
      { titre: "Terminer un module e-learning interne", etapes: ["Dans « En cours et à venir », ouvrez le module et ses supports.", "Cliquez sur « J’ai terminé ce module »."] },
      { titre: "Récupérer une attestation", etapes: ["Dans « Historique », repérez la formation.", "Cliquez sur le nom du justificatif."] },
    ],
    reglesEtBlocages: [
      "Seul un module interne planifié ou en cours peut être terminé par le salarié. Les autres formations sont clôturées par l'équipe formation.",
      "Une formation terminée ne change jamais vos notes de compétences.",
      "Aucun coût n'est affiché.",
    ],
    actionsDisponibles: [
      { libelle: "J’ai terminé ce module", effet: "Passe le module à « Terminé ». Enregistré aussitôt." },
      { libelle: "Nom d'un justificatif", effet: "Ouvre le PDF ou l'image, ou télécharge le fichier." },
    ],
    questionsFrequentes: [
      { question: "Ma demande est acceptée mais les dates sont « À définir » : pourquoi ?", reponse: "L'équipe formation doit encore la planifier sur une session ou des dates." },
      { question: "Qui ajoute mon attestation ?", reponse: "L'équipe formation, depuis « Pilotage »." },
    ],
    sourceDonnees: ["Réalisations (formation_realisations)", "Besoins (formation_besoins)", "Justificatifs (formation_justificatifs)"],
    droitsAcces: [{ profil: "Tous les salariés", acces: "Ses propres formations, sans aucun coût." }],
    motsCles: ["mes formations", "à venir", "historique", "attestation", "terminer un module"],
    visite: [
      { cible: "formation-suivi-besoins", titre: "Vos besoins et demandes", texte: "Où en est chaque demande : à valider, à compléter, acceptée ou refusée." },
      { cible: "formation-suivi-a-venir", titre: "En cours et à venir", texte: "Vos formations acceptées, avec leurs dates. Un module interne se termine ici, d'un clic sur « J’ai terminé ce module »." },
      { cible: "formation-suivi-historique", titre: "Votre historique", texte: "Vos formations passées et leurs justificatifs. Elles ne modifient pas vos notes de compétences." },
    ],
  },
  {
    id: "formation-suivi-equipe",
    module: "Formation",
    onglet: "Suivi > Mon équipe",
    chemin: "Formation > Suivi > Mon équipe",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["manager"],
    objectif: "Suivre les formations de vos collaborateurs directs et leur budget.",
    prerequis: ["Encadrer au moins un salarié présent."],
    etapesProcess: [{ titre: "Suivre un collaborateur", etapes: ["Dans les filtres, choisissez « Salarié », et un état si besoin.", "Cliquez sur « Filtrer ».", "Exportez la vue avec « Excel » ou « CSV » si nécessaire."] }],
    reglesEtBlocages: ["L'ouverture de cet écran est tracée au journal des consultations.", "Les indicateurs portent sur l'année entière, sans tenir compte des filtres.", "Le manager consulte : la planification et la clôture relèvent de l'équipe formation."],
    actionsDisponibles: [
      { libelle: "Filtrer", effet: "Limite la liste par état, salarié ou dates de début." },
      { libelle: "Excel, CSV", effet: "Téléchargent la vue filtrée. L'export est tracé." },
    ],
    questionsFrequentes: [{ question: "Pourquoi la jauge de budget est-elle absente ?", reponse: "La visibilité des coûts pour les managers a été désactivée dans les paramètres du module." }],
    sourceDonnees: ["Réalisations (formation_realisations)", "Enveloppes (formation_budgets)", "Table centrale des salariés (collaborateurs)"],
    droitsAcces: [{ profil: "Manager", acces: "Formations de ses collaborateurs directs ; coûts selon le réglage du module." }],
    motsCles: ["suivi équipe", "indicateurs", "taux de réalisation", "jauge", "export"],
    visite: [
      { cible: "formation-suivi-indicateurs", titre: "Les indicateurs de votre équipe", texte: "Besoins, formations à planifier, en cours et terminées, taux de réalisation et heures, sur l'année." },
      { cible: "formation-suivi-jauge", titre: "Le budget de votre équipe", texte: "La jauge compare le consommé à l'enveloppe annuelle et signale l'approche du seuil d'alerte." },
      { cible: "formation-suivi-liste", titre: "Les formations de votre équipe", texte: "État, dates et détail de chaque formation. Les filtres et les exports se trouvent juste au-dessus." },
    ],
    annonce: { sur: "formation-suivi-mes", cible: "formation-suivi-equipe", titre: "Suivi de mon équipe", texte: `Indicateurs, budget et formations de vos collaborateurs directs. ${RELANCER}` },
  },
  {
    id: "formation-suivi-pilotage",
    module: "Formation",
    onglet: "Suivi > Pilotage",
    chemin: "Formation > Suivi > Pilotage",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["gestion"],
    objectif: "Planifier, suivre et clôturer les formations de toute l'entreprise.",
    prerequis: ["Appartenir à l'équipe formation (responsable ou gestionnaire).", "Avoir des besoins acceptés, qui créent les lignes « À planifier »."],
    etapesProcess: [
      { titre: "Regrouper et planifier", etapes: ["Dans le tableau, cochez les lignes « À planifier » ou « Reporté ».", "Choisissez une session de la même formation, ou saisissez des dates libres.", "Vérifiez le coût et le chargé de formation.", "Cliquez sur « Planifier la sélection »."] },
      { titre: "Clôturer une formation", etapes: ["Sur la ligne, ouvrez « Mettre à jour ».", "Choisissez « Terminé », la présence et, si connu, le coût réel.", "Cliquez sur « Enregistrer ».", "Ouvrez « Joindre un justificatif » pour ajouter l'attestation."] },
    ],
    reglesEtBlocages: [
      "Le coût, et une session ou une date de début, sont obligatoires pour planifier.",
      "Annuler ou reporter exige un motif d'au moins 3 caractères.",
      "Session complète : refus ou liste d'attente, selon le réglage du module.",
      "10 justificatifs au plus par formation.",
      "Une ligne « Terminé » ou « Annulé » ne change plus d'état.",
      "Changer de filtre ou d'onglet efface les cases cochées.",
    ],
    actionsDisponibles: [
      { libelle: "Planifier la sélection", effet: "Affecte la session ou les dates aux lignes cochées et prévient les salariés." },
      { libelle: "Mettre à jour", effet: "Ouvre le changement d'état d'une ligne. Rien n'est enregistré avant « Enregistrer »." },
      { libelle: "Joindre un justificatif", effet: "Ajoute une attestation, un émargement ou un certificat, visible par le salarié." },
      { libelle: "Liste d’attente", effet: "Affiche les salariés en attente d'une place." },
      { libelle: "Excel, CSV", effet: "Téléchargent la vue filtrée. L'export est tracé." },
    ],
    questionsFrequentes: [
      { question: "Pourquoi une ligne n'a-t-elle pas de case à cocher ?", reponse: "Seules les lignes « À planifier », « Reporté » et « Planifié » peuvent être sélectionnées." },
      { question: "Un module interne passe-t-il seul « En cours » ?", reponse: "Oui, à sa date de début." },
      { question: "Pourquoi une ligne affiche-t-elle « Ancien salarié » ?", reponse: "Les données de ce salarié ont été effacées (RGPD). Sa formation terminée reste, sans nom ni attestation, pour que les bilans et le budget de l'année restent exacts." },
    ],
    sourceDonnees: ["Réalisations (formation_realisations)", "Sessions (formation_sessions)", "Justificatifs (formation_justificatifs)"],
    droitsAcces: [{ profil: "Équipe formation (responsable, gestionnaire)", acces: "Toutes les formations, avec les coûts, en lecture et en modification." }],
    motsCles: ["pilotage", "planifier", "clôturer", "reporter", "liste d'attente", "justificatif", "présence"],
    visite: [
      { cible: "formation-suivi-indicateurs", titre: "Le tableau de bord", texte: "Besoins, formations à planifier, taux de réalisation, heures et montant engagé sur l'année affichée." },
      { cible: "formation-suivi-planifier", titre: "Regrouper et planifier", texte: "Cochez les lignes dans le tableau, choisissez une session ou des dates, puis « Planifier la sélection »." },
      { cible: "formation-suivi-liste", titre: "Suivre et clôturer", texte: "« Mettre à jour » change l'état d'une formation ; « Joindre un justificatif » ajoute l'attestation. Filtres et exports sont en haut du tableau." },
    ],
    annonce: { sur: "formation-suivi-mes", cible: "formation-suivi-pilotage", titre: "Pilotage", texte: `Planification, suivi et clôture des formations de toute l'entreprise. ${RELANCER}` },
  },
  {
    id: "formation-budget",
    module: "Formation",
    onglet: "Budget",
    chemin: "Formation > Budget",
    adresse: "/formation?onglet=budget",
    rolesAutorises: TOUS,
    droits: ["manager", "budget"],
    objectif: "Suivre la consommation des enveloppes annuelles de formation par équipe.",
    prerequis: ["Encadrer une équipe, appartenir à l'équipe formation ou à un service autorisé à lire le budget."],
    etapesProcess: [
      { titre: "Contrôler le budget d'une année", etapes: ["Choisissez l'année en haut de l'écran.", "Lisez l'état de chaque jauge : Normal, Attention ou Dépassé.", "Exportez avec « Budget Excel » ou « Budget CSV »."] },
      { titre: "Modifier une enveloppe", etapes: ["Dans « Détail par équipe », saisissez le montant dans la colonne « Modifier ».", "Cliquez sur « OK » : le montant est enregistré aussitôt."] },
    ],
    reglesEtBlocages: [
      "Année civile. Consommé = planifié + en cours + réalisé, au coût réel s'il est connu.",
      "Alerte à partir du seuil réglé, 80 % par défaut.",
      "Au-delà de 100 %, une nouvelle acceptation demande une dérogation RH, selon le réglage.",
      "Le solde positif de l'année précédente est reporté, selon le réglage.",
      "Seuls le responsable et le paramétrage de l'équipe formation modifient une enveloppe.",
    ],
    actionsDisponibles: [
      { libelle: "Budget Excel, Budget CSV", effet: "Téléchargent les enveloppes de l'année affichée." },
      { libelle: "Détail Excel, Détail CSV", effet: "Téléchargent les formations imputées, avec les filtres affichés. Lecteurs du budget complet seulement." },
      { libelle: "OK (colonne Modifier)", effet: "Enregistre le nouveau montant de l'enveloppe et trace la modification." },
    ],
    questionsFrequentes: [
      { question: "Pourquoi une formation non commencée est-elle déjà comptée ?", reponse: "Le coût est engagé dès la planification." },
      { question: "Une enveloppe dépassée bloque-t-elle tout ?", reponse: "Non, la jauge n'empêche rien d'elle-même. La validation RH d'un nouveau besoin exige alors une dérogation motivée ou « Hors enveloppe »." },
    ],
    sourceDonnees: ["Enveloppes par service et par année (formation_budgets)", "Réalisations (formation_realisations)"],
    droitsAcces: [
      { profil: "Manager", acces: "Enveloppes de ses équipes, en lecture." },
      { profil: "Équipe formation (tous rôles) et services lecteurs", acces: "Toutes les équipes, consolidation et exports détaillés." },
      { profil: "Responsable et paramétrage", acces: "En plus : modification des enveloppes." },
    ],
    motsCles: ["budget", "enveloppe", "jauge", "consommé", "solde", "report", "dépassement"],
    visite: [
      { cible: "formation-budget-annee", titre: "L'année et les exports", texte: "Choisissez l'année à afficher. Les exports téléchargent les données de cette année." },
      { cible: "formation-budget-synthese", titre: "La synthèse", texte: "Enveloppes, consommé, solde et hors enveloppe. Le consommé compte les formations planifiées, en cours et réalisées." },
      { cible: "formation-budget-jauges", titre: "Une jauge par équipe", texte: "Elle passe de Normal à Attention, puis à Dépassé. Au-delà de 100 %, une dérogation RH peut être exigée." },
      { cible: "formation-budget-detail", titre: "Le détail par équipe", texte: "Enveloppe, report, planifié, en cours, réalisé et solde de chaque équipe." },
      { cible: "formation-budget-consolidation", titre: "La consolidation", texte: "Le consommé par équipe, thème, origine et mois, selon les filtres choisis en haut.", droits: ["budget"] },
    ],
  },
  {
    id: "formation-competences-mes",
    module: "Formation",
    onglet: "Compétences > Mes compétences",
    chemin: "Formation > Compétences > Mes compétences",
    adresse: "/formation?onglet=competences&vue=mes",
    rolesAutorises: TOUS,
    objectif: "Consulter ses notes de compétences et préparer son entretien.",
    prerequis: ["Avoir au moins une note validée pour voir son profil."],
    etapesProcess: [{ titre: "S'auto-évaluer avant l'entretien", etapes: ["Dans « Mon auto-évaluation », choisissez une compétence.", "Saisissez votre niveau de 1 à 10 et, si besoin, un commentaire.", "Cliquez sur « Enregistrer mon auto-évaluation »."] }],
    reglesEtBlocages: [
      "Échelle de 1 à 10, en 4 paliers : Junior, Confirmé, Senior et Expert.",
      "La note officielle vient de votre manager, validée par les RH. Votre auto-évaluation ne la remplace jamais.",
      "La moyenne de votre service est masquée si trop peu de personnes sont notées.",
      "Le radar demande au moins 3 familles de compétences notées.",
    ],
    actionsDisponibles: [
      { libelle: "Enregistrer mon auto-évaluation", effet: "Transmet votre niveau estimé à votre manager." },
      { libelle: "Se former", effet: "Ouvre le catalogue filtré sur la compétence." },
      { libelle: "Transmettre", effet: "Ouvre la proposition d'un module e-learning. Visible au palier Expert." },
    ],
    questionsFrequentes: [
      { question: "Une formation terminée augmente-t-elle ma note ?", reponse: "Non. Seule une évaluation validée la modifie." },
      { question: "À quoi sert le niveau attendu ?", reponse: "C'est un repère indicatif pour votre service, sans obligation." },
    ],
    sourceDonnees: ["Notes (formation_niveaux)", "Auto-évaluations (formation_auto_evaluations)", "Niveaux attendus par service (formation_niveaux_attendus)", "Référentiel (formation_competences)"],
    droitsAcces: [{ profil: "Tous les salariés", acces: "Ses propres notes, et la moyenne anonyme de son service." }],
    motsCles: ["mes compétences", "note", "palier", "auto-évaluation", "radar", "niveau attendu"],
    visite: [
      { cible: "formation-competences-vues", titre: "Les rubriques des compétences", texte: "Tout le monde voit ses compétences et le radar. Les managers et l'équipe formation disposent aussi d'écrans d'analyse." },
      { cible: "formation-competences-notes", titre: "Vos notes", texte: "Votre niveau validé, de 1 à 10, par famille. « Se former » ouvre les formations liées à la compétence." },
      { cible: "formation-competences-auto", titre: "Votre auto-évaluation", texte: "Elle aide à préparer l'entretien avec votre manager. Elle ne remplace jamais la note officielle." },
      { cible: "formation-competences-profil", titre: "Votre profil", texte: "Le radar compare vos moyennes par famille à celles de votre service, si assez de personnes y sont notées." },
    ],
  },
  {
    id: "formation-competences-tableau",
    module: "Formation",
    onglet: "Compétences > Tableau",
    chemin: "Formation > Compétences > Tableau",
    adresse: null,
    rolesAutorises: TOUS,
    droits: PILOTES,
    objectif: "Consulter, filtrer et mettre à jour les notes de compétences de son périmètre.",
    prerequis: ["Encadrer au moins un salarié, ou appartenir à l'équipe formation (responsable, gestionnaire ou paramétrage)."],
    etapesProcess: [
      { titre: "Proposer ou appliquer une note", etapes: ["Cliquez sur « Ajouter une note », ou sur l'action d'une ligne.", "Choisissez le salarié et la compétence si le panneau les demande.", "Réglez la note, la source et le motif.", "Cliquez sur « Proposer (validation RH) » ou, côté RH, sur « Appliquer la note »."] },
      { titre: "Revenir à une note précédente (RH)", etapes: ["Ouvrez la note du salarié.", "Dans « Historique de la note », saisissez le motif du retour.", "Cliquez sur « Revenir à … »."] },
    ],
    reglesEtBlocages: [
      "Personne ne modifie ses propres notes.",
      "Motif d'au moins 3 caractères et source obligatoires.",
      "Une seule proposition en cours par salarié et par compétence.",
      "La note proposée par un manager n'est officielle qu'après validation RH.",
      "L'ouverture de cet écran est tracée au journal des consultations.",
      "Vos filtres sont mémorisés dans ce navigateur, sauf le salarié choisi.",
    ],
    actionsDisponibles: [
      { libelle: "Ajouter une note", effet: "Ouvre un panneau de saisie. Rien n'est enregistré avant sa validation." },
      { libelle: "Vue matrice (salariés × compétences)", effet: "Affiche une colonne par compétence." },
      { libelle: "Réinitialiser", effet: "Retire tous les filtres et tris, et efface leur mémorisation." },
      { libelle: "Excel (vue filtrée), CSV", effet: "Téléchargent les lignes filtrées. L'export est tracé." },
    ],
    questionsFrequentes: [
      { question: "Comment trier sur plusieurs colonnes ?", reponse: "Cliquez sur un premier en-tête, puis sur le suivant en maintenant la touche Maj." },
      { question: "Comment voir l'évolution d'un salarié ?", reponse: "Cliquez sur son nom : sa fiche affiche les notes et leurs courbes." },
    ],
    sourceDonnees: ["Notes et propositions de notes (formation_niveaux, formation_notes_demandes)", "Table centrale des salariés (collaborateurs)"],
    droitsAcces: [
      { profil: "Manager", acces: "Ses collaborateurs directs ; les notes sont proposées aux RH." },
      { profil: "Équipe formation (responsable, gestionnaire, paramétrage)", acces: "Toute l'entreprise." },
    ],
    motsCles: ["tableau", "note", "matrice", "filtres", "proposer une note", "historique de la note"],
    visite: [
      { cible: "formation-competences-vues", titre: "Les rubriques des compétences", texte: "Tableau, cartographie, radar et analyses présentent les mêmes notes validées sous des angles différents." },
      { cible: "formation-tableau-filtres", titre: "Filtrer les notes", texte: "Service, manager, famille, palier ou statut se combinent. Vos filtres sont repris à votre retour." },
      { cible: "formation-tableau-actions", titre: "Compter, exporter, noter", texte: "Les compteurs suivent les filtres. « Ajouter une note » exige une source et un motif ; la note d'un manager passe par une validation RH." },
      { cible: "formation-tableau-notes", titre: "Les notes", texte: "Cliquez sur un en-tête pour trier, ou sur un nom pour ouvrir la fiche du salarié et l'évolution de ses notes." },
    ],
    annonce: { sur: "formation-competences-mes", cible: "formation-competences-tableau", titre: "Tableau des compétences", texte: `Les notes de votre périmètre, à filtrer, exporter et mettre à jour. ${RELANCER}` },
  },
  {
    id: "formation-competences-fiche",
    module: "Formation",
    onglet: "Compétences > Fiche salarié",
    chemin: "Formation > Compétences > Tableau > nom d'un salarié",
    adresse: null,
    rolesAutorises: TOUS,
    droits: PILOTES,
    objectif: "Voir toutes les compétences d'un salarié et leur évolution.",
    prerequis: ["Le salarié doit être dans votre périmètre et avoir au moins une note ou une proposition."],
    etapesProcess: [{ titre: "Préparer un entretien", etapes: ["Dans « Tableau », cliquez sur le nom du salarié.", "Comparez la note, l'écart à l'attendu et l'auto-évaluation.", "Consultez les courbes d'évolution."] }],
    reglesEtBlocages: ["L'ouverture de la fiche est tracée au journal des consultations.", "Écran en lecture seule : les notes se modifient depuis le tableau."],
    actionsDisponibles: [{ libelle: "Retour au tableau", effet: "Revient au tableau des notes." }],
    questionsFrequentes: [{ question: "Pourquoi la fiche est-elle introuvable ?", reponse: "Le salarié n'a aucune note, ou il est hors de votre périmètre." }],
    sourceDonnees: ["Notes et historique (formation_niveaux, formation_notes_historique)", "Table centrale des salariés (collaborateurs)"],
    droitsAcces: [
      { profil: "Manager", acces: "Ses collaborateurs directs." },
      { profil: "Équipe formation (responsable, gestionnaire, paramétrage)", acces: "Tous les salariés." },
    ],
    motsCles: ["fiche salarié", "évolution", "courbe", "écart à l'attendu"],
    visite: [
      { cible: "formation-competences-fiche-notes", titre: "Les compétences du salarié", texte: "Note, date, source, statut, écart au niveau attendu et auto-évaluation, compétence par compétence." },
      { cible: "formation-competences-fiche-courbes", titre: "L'évolution des notes", texte: "Une courbe par compétence dont la note a changé." },
    ],
  },
  {
    id: "formation-competences-carte",
    module: "Formation",
    onglet: "Compétences > Cartographie",
    chemin: "Formation > Compétences > Cartographie",
    adresse: "/formation?onglet=competences&vue=carte",
    rolesAutorises: TOUS,
    droits: PILOTES,
    objectif: "Repérer d'un coup d'œil les services forts ou fragiles par famille de compétences.",
    prerequis: ["Des notes validées dans votre périmètre."],
    etapesProcess: [{ titre: "Explorer la carte", etapes: ["Choisissez la mesure : note moyenne, nombre d'experts ou écart moyen au niveau attendu.", "Cliquez sur « Afficher ».", "Cliquez sur une famille pour voir ses compétences, ou sur une case pour son détail."] }],
    reglesEtBlocages: ["Une case est masquée si trop peu de personnes y sont notées.", "Sur téléphone, une liste par famille remplace la carte."],
    actionsDisponibles: [
      { libelle: "Afficher", effet: "Applique la mesure choisie." },
      { libelle: "Excel, CSV", effet: "Téléchargent la carte affichée. L'export est tracé." },
      { libelle: "Ouvrir dans le tableau", effet: "Depuis le détail d'une case, ouvre les notes correspondantes." },
    ],
    questionsFrequentes: [{ question: "Pourquoi une case est-elle masquée ?", reponse: "Pour protéger les personnes : l'effectif noté est inférieur au minimum réglé, 5 par défaut." }],
    sourceDonnees: ["Notes validées (formation_niveaux)", "Niveaux attendus par service (formation_niveaux_attendus)"],
    droitsAcces: [
      { profil: "Manager", acces: "Ses collaborateurs directs." },
      { profil: "Équipe formation (responsable, gestionnaire, paramétrage)", acces: "Toute l'entreprise." },
    ],
    motsCles: ["cartographie", "carte de chaleur", "service", "famille", "experts", "écart"],
    visite: [{ cible: "formation-competences-carte-bloc", titre: "La cartographie", texte: "Chaque case croise un service et une famille : note moyenne, nombre d'experts ou écart à l'attendu. Les petits effectifs sont masqués." }],
  },
  {
    id: "formation-competences-radar",
    module: "Formation",
    onglet: "Compétences > Radar comparatif",
    chemin: "Formation > Compétences > Radar comparatif",
    adresse: "/formation?onglet=competences&vue=radar",
    rolesAutorises: TOUS,
    objectif: "Comparer jusqu'à 3 profils de compétences.",
    prerequis: ["Des notes validées dans les profils comparés."],
    etapesProcess: [{ titre: "Comparer des profils", etapes: ["Choisissez jusqu'à 3 profils.", "Choisissez les axes : par famille, ou les compétences d'une famille.", "Cliquez sur « Comparer »."] }],
    reglesEtBlocages: ["Seuls les axes notés dans tous les profils sont comparés, 8 au plus par famille détaillée.", "Un service ou une équipe avec trop peu de personnes notées est masqué.", "Comparer un salarié nommé est tracé au journal des consultations."],
    actionsDisponibles: [{ libelle: "Comparer", effet: "Affiche les profils choisis. N'enregistre aucune donnée métier." }],
    questionsFrequentes: [{ question: "Pourquoi une famille n'apparaît-elle pas ?", reponse: "Elle n'est pas notée dans tous les profils choisis : elle est listée sous le radar." }],
    sourceDonnees: ["Notes validées (formation_niveaux)", "Niveaux attendus par service (formation_niveaux_attendus)"],
    droitsAcces: [
      { profil: "Collaborateur", acces: "Son profil, l'entreprise et les services, en moyennes." },
      { profil: "Manager", acces: "En plus : ses collaborateurs directs et son équipe." },
      { profil: "Équipe formation (responsable, gestionnaire, paramétrage)", acces: "Tous les salariés, équipes et services." },
    ],
    motsCles: ["radar", "comparer", "profil", "moyenne", "axes"],
    visite: [
      { cible: "formation-radar-choix", titre: "Choisir les profils", texte: "Comparez jusqu'à 3 profils proposés dans ces listes, par famille ou par compétence." },
      { cible: "formation-radar-resultat", titre: "Lire le radar", texte: "Seuls les axes notés dans tous les profils sont comparés. Les autres sont listés dessous." },
    ],
  },
  {
    id: "formation-competences-analyses",
    module: "Formation",
    onglet: "Compétences > Analyses",
    chemin: "Formation > Compétences > Analyses",
    adresse: "/formation?onglet=competences&vue=analyses",
    rolesAutorises: TOUS,
    droits: PILOTES,
    objectif: "Repérer les forces, les compétences fragiles et les écarts aux niveaux attendus.",
    prerequis: ["Des notes validées ; des niveaux attendus définis pour le calcul des écarts."],
    etapesProcess: [{ titre: "Traiter une compétence fragile", etapes: ["Repérez-la dans « Dépendances, compétences peu couvertes et écarts ».", "Choisissez une action : « Formations », « Exprimer un besoin », « Recrutement » ou « Solliciter l’expert »."] }],
    reglesEtBlocages: ["Dépendance : trop peu d'experts sur la compétence. Vigilance : aucun expert, ou trop peu de salariés à 6 ou plus.", "Les seuils sont réglés dans les paramètres du module.", "Les moyennes sur de petits effectifs ne sont pas affichées."],
    actionsDisponibles: [
      { libelle: "Exprimer un besoin", effet: "Ouvre un nouveau besoin déjà prérempli. Rien n'est envoyé." },
      { libelle: "Solliciter l’expert", effet: "Envoie une notification aux experts de la compétence, après confirmation." },
      { libelle: "Formations", effet: "Ouvre le catalogue filtré sur la compétence." },
    ],
    questionsFrequentes: [{ question: "Pourquoi le bloc Besoins est-il vide ?", reponse: "Aucun niveau attendu n'est défini : ils se règlent dans « Référentiel »." }],
    sourceDonnees: ["Notes validées (formation_niveaux)", "Niveaux attendus par service (formation_niveaux_attendus)"],
    droitsAcces: [
      { profil: "Manager", acces: "Ses collaborateurs directs." },
      { profil: "Équipe formation (responsable, gestionnaire, paramétrage)", acces: "Toute l'entreprise." },
    ],
    motsCles: ["analyses", "dépendance", "vigilance", "forces", "écarts", "solliciter un expert"],
    visite: [
      { cible: "formation-analyses-synthese", titre: "La couverture des compétences", texte: "« Dépendance » signale trop peu d'experts ; « Vigilance », une compétence peu couverte ; « Sous l’attendu », des écarts au niveau visé." },
      { cible: "formation-analyses-actions", titre: "Agir sur une fragilité", texte: "Pour chaque compétence fragile : trouver une formation, exprimer un besoin, recruter ou solliciter un expert." },
    ],
  },
  {
    id: "formation-competences-validations",
    module: "Formation",
    onglet: "Compétences > Validations",
    chemin: "Formation > Compétences > Validations",
    adresse: "/formation?onglet=competences&vue=validations",
    rolesAutorises: TOUS,
    droits: PILOTES,
    objectif: "Traiter les propositions de notes et suivre celles qu'on a émises.",
    prerequis: ["Avoir une proposition à valider, ou en avoir émis une."],
    etapesProcess: [
      { titre: "Valider une note", etapes: ["Lisez l'ancienne et la nouvelle note, la source et le motif.", "Cliquez sur « Valider », « Compléter » ou « Refuser »."] },
      { titre: "Compléter sa proposition", etapes: ["Dans « Mes propositions récentes », lisez le commentaire.", "Saisissez la note et le motif, puis cliquez sur « Renvoyer »."] },
    ],
    reglesEtBlocages: ["Commentaire d'au moins 5 caractères pour refuser ou demander un complément.", "Personne ne valide une note qui le concerne.", "Une proposition en attente depuis plus de 5 jours, par défaut, déclenche un rappel."],
    actionsDisponibles: [
      { libelle: "Valider", effet: "Fait avancer la proposition ; la validation RH rend la note officielle." },
      { libelle: "Compléter", effet: "Renvoie la proposition à son auteur." },
      { libelle: "Refuser", effet: "Clôt la proposition. La note en vigueur ne change pas." },
      { libelle: "Annuler", effet: "Retire votre propre proposition tant qu'elle n'est pas traitée." },
    ],
    questionsFrequentes: [{ question: "Quand la note devient-elle officielle ?", reponse: "À la validation RH. En attendant, l'ancienne note reste en vigueur." }],
    sourceDonnees: ["Propositions de notes (formation_notes_demandes)", "Notes (formation_niveaux)"],
    droitsAcces: [
      { profil: "Manager", acces: "Les propositions qui attendent sa validation et celles qu'il a émises." },
      { profil: "Équipe formation (responsable, gestionnaire, paramétrage)", acces: "Validation RH des propositions." },
    ],
    motsCles: ["validations", "proposition de note", "refuser", "compléter", "renvoyer"],
    visite: [
      { cible: "formation-validations-a-valider", titre: "Les notes à valider", texte: "Ancienne note, nouvelle note, source et motif. Un commentaire est exigé pour refuser ou demander un complément." },
      { cible: "formation-validations-emises", titre: "Vos propositions", texte: "Suivez ici les notes que vous avez proposées. Vous pouvez les compléter ou les annuler tant qu'elles sont en cours." },
    ],
  },
  {
    id: "formation-competences-referentiel",
    module: "Formation",
    onglet: "Compétences > Référentiel",
    chemin: "Formation > Compétences > Référentiel",
    adresse: "/formation?onglet=competences&vue=referentiel",
    rolesAutorises: TOUS,
    droits: ["parametrage"],
    objectif: "Administrer l'échelle, les familles, les compétences et les niveaux attendus.",
    prerequis: ["Appartenir à l'équipe formation (responsable, gestionnaire ou paramétrage)."],
    etapesProcess: [
      { titre: "Ajouter une compétence", etapes: ["Dans « Ajouter une compétence », saisissez son libellé et sa famille.", "Cliquez sur « Enregistrer »."] },
      { titre: "Fusionner deux compétences", etapes: ["Choisissez la compétence source, qui sera archivée, puis la cible.", "Lisez l'impact affiché.", "Cliquez sur « Fusionner », puis confirmez."] },
      { titre: "Définir un niveau attendu", etapes: ["Choisissez le service et la compétence.", "Saisissez le niveau de 1 à 10, puis cliquez sur « Enregistrer »."] },
    ],
    reglesEtBlocages: [
      "Échelle modifiable par le responsable et les gestionnaires seulement ; les seuils doivent se suivre : Confirmé, puis Senior, puis Expert.",
      "Une fusion garde la meilleure note de chaque salarié sur la cible. Elle ne s'annule pas d'un clic.",
      "Une compétence déjà utilisée s'archive ; elle ne se supprime pas.",
      "Une famille ne s'archive que si elle n'a plus de compétence active.",
      "Les niveaux attendus sont indicatifs : ils ne bloquent rien.",
    ],
    actionsDisponibles: [
      { libelle: "Enregistrer l’échelle", effet: "Recalcule les paliers et les droits d'expert, après confirmation." },
      { libelle: "Fusionner", effet: "Rattache notes, formations, besoins et propositions à la cible, et archive la source." },
      { libelle: "Archiver, Réactiver", effet: "Retire une compétence ou une famille des choix, ou l'y remet. L'historique est conservé." },
      { libelle: "Supprimer", effet: "Supprime définitivement une compétence jamais utilisée, après confirmation." },
    ],
    questionsFrequentes: [{ question: "Que devient un expert si je relève le palier Expert ?", reponse: "Il peut perdre le droit de proposer un module. Les modules déjà publiés restent au catalogue." }],
    sourceDonnees: ["Référentiel (formation_competences, formation_familles)", "Niveaux attendus par service (formation_niveaux_attendus)", "Paramètres (formation_parametres)"],
    droitsAcces: [
      { profil: "Équipe formation (responsable, gestionnaire)", acces: "Modification complète, échelle comprise." },
      { profil: "Équipe formation (paramétrage)", acces: "Modification, sauf l'échelle." },
    ],
    motsCles: ["référentiel", "échelle", "palier", "famille", "fusion", "archiver", "niveaux attendus"],
    visite: [
      { cible: "formation-referentiel-echelle", titre: "L'échelle et les paliers", texte: "Les seuils de Junior à Expert. Le palier Expert ouvre la proposition de modules e-learning." },
      { cible: "formation-referentiel-familles", titre: "Les familles", texte: "Elles regroupent les compétences. Vous pouvez les renommer, les fusionner ou les archiver." },
      { cible: "formation-referentiel-attendus", titre: "Les niveaux attendus", texte: "Un repère par service, qui sert à calculer les écarts. Il n'oblige à rien." },
      { cible: "formation-referentiel-liste", titre: "Les compétences", texte: "Modifiez ou archivez une compétence ici. Seule une compétence jamais utilisée peut être supprimée." },
    ],
  },
  {
    id: "formation-propositions",
    module: "Formation",
    onglet: "Propositions e-learning",
    chemin: "Formation > Propositions e-learning",
    adresse: "/formation?onglet=propositions",
    rolesAutorises: TOUS,
    objectif: "Proposer un module e-learning interne et suivre sa validation.",
    prerequis: ["Pour proposer : avoir au moins une compétence validée au palier Expert, 9/10 par défaut."],
    etapesProcess: [
      { titre: "Du projet à la publication", etapes: ["L'expert clique sur « Proposer un module e-learning », remplit la proposition et l'envoie.", "Son manager valide, puis l'équipe formation.", "L'expert dépose les supports, puis livre le contenu.", "L'équipe formation contrôle, puis publie le module au catalogue."] },
    ],
    reglesEtBlocages: ["2 propositions en cours au plus par salarié, par défaut.", "Le niveau d'expert est revérifié à chaque enregistrement et à chaque envoi.", "Une proposition en attente depuis 5 jours ouvrés, par défaut, déclenche une relance."],
    actionsDisponibles: [
      { libelle: "Proposer un module e-learning", effet: "Ouvre le formulaire de proposition. Visible des experts seulement." },
      { libelle: "Titre d'une proposition", effet: "Ouvre son détail, avec les actions possibles." },
    ],
    questionsFrequentes: [{ question: "Pourquoi n'ai-je pas le bouton « Proposer » ?", reponse: "Aucune de vos compétences n'est validée au palier Expert." }],
    sourceDonnees: ["Propositions (formation_propositions)", "Notes validées (formation_niveaux)"],
    droitsAcces: [
      { profil: "Salarié expert", acces: "Création et suivi de ses propositions." },
      { profil: "Manager", acces: "Première validation des propositions de ses collaborateurs directs." },
      { profil: "Équipe formation (responsable, gestionnaire)", acces: "Seconde validation, contrôle et publication." },
      { profil: "Autres salariés", acces: "Écran visible, sans possibilité de proposer." },
    ],
    motsCles: ["proposition", "e-learning", "expert", "module interne", "publication"],
    visite: [
      { cible: "formation-propositions-partager", titre: "Partager votre expertise", texte: "Un salarié expert peut proposer un module e-learning. Il est validé par son manager, puis par l'équipe formation." },
      { cible: "formation-propositions-a-valider", titre: "À valider", texte: "Les propositions qui attendent votre décision. Ouvrez-en une pour la valider, la faire compléter ou la refuser." },
      { cible: "formation-propositions-mes", titre: "Vos propositions", texte: "Retrouvez leur statut, les commentaires reçus et la suite à donner." },
    ],
  },
  {
    id: "formation-proposition-nouvelle",
    module: "Formation",
    onglet: "Propositions e-learning > Proposer un module e-learning",
    chemin: "Formation > Propositions e-learning > Proposer un module e-learning",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["expert"],
    objectif: "Décrire un module e-learning et l'envoyer en validation.",
    prerequis: ["Avoir une compétence validée au palier Expert."],
    etapesProcess: [{ titre: "Envoyer une proposition", etapes: ["Choisissez la compétence d'expertise et le titre.", "Décrivez les objectifs, le public cible et le plan.", "Indiquez la durée, le format et le temps de préparation estimé.", "Cliquez sur « Envoyer la proposition », ou sur « Enregistrer le brouillon »."] }],
    reglesEtBlocages: ["Obligatoires à l'envoi : compétence, titre, objectifs, public cible, durée, format, plan et temps estimé.", "Au maximum de propositions en cours, un brouillon reste possible mais l'envoi est refusé.", "Quitter l'écran sans enregistrer efface la saisie."],
    actionsDisponibles: [
      { libelle: "Envoyer la proposition", effet: "Lance la validation et prévient le premier valideur." },
      { libelle: "Enregistrer le brouillon", effet: "Garde la saisie sans prévenir personne." },
    ],
    questionsFrequentes: [{ question: "Faut-il joindre les supports dès maintenant ?", reponse: "Non. Ils se déposent après les deux validations." }],
    sourceDonnees: ["Propositions (formation_propositions)"],
    droitsAcces: [{ profil: "Salarié expert", acces: "Ses propres propositions." }],
    motsCles: ["nouvelle proposition", "objectifs", "plan", "brouillon"],
    visite: [{ cible: "formation-proposition-formulaire", titre: "Décrire votre module", texte: "Compétence, objectifs, public, durée et plan sont exigés à l'envoi. Un brouillon peut rester incomplet." }],
  },
  {
    id: "formation-proposition",
    module: "Formation",
    onglet: "Propositions e-learning > détail d'une proposition",
    chemin: "Formation > Propositions e-learning > titre d'une proposition",
    adresse: null,
    rolesAutorises: TOUS,
    objectif: "Suivre une proposition, la valider ou en livrer le contenu.",
    prerequis: ["Être l'auteur, son valideur ou membre de l'équipe formation."],
    etapesProcess: [
      { titre: "Livrer le contenu", etapes: ["Déposez vos supports avec « Ajouter ».", "Renseignez le temps consommé et la date cible, puis « Enregistrer le suivi ».", "Cliquez sur « Livrer le contenu », puis confirmez."] },
      { titre: "Contrôler et publier (équipe formation)", etapes: ["Ouvrez chaque support.", "Cliquez sur « Publier au catalogue », ou sur « Demander une correction » avec un commentaire."] },
    ],
    reglesEtBlocages: [
      "Formats acceptés : PDF, DOCX, PPTX, XLSX, PNG et JPG. 900 Ko par envoi par défaut, 5 fichiers par envoi, 20 supports au plus.",
      "Pour une vidéo, déposez un document qui contient son lien.",
      "Au moins un support pour livrer.",
      "Commentaire obligatoire pour un refus, un complément ou une correction.",
      "Le retrait d'une proposition est définitif.",
    ],
    actionsDisponibles: [
      { libelle: "Livrer le contenu", effet: "Transmet les supports à l'équipe formation pour contrôle, après confirmation." },
      { libelle: "Publier au catalogue", effet: "Crée le module dans le catalogue, au nom de son auteur." },
      { libelle: "Retirer la proposition", effet: "Abandonne définitivement la proposition, après confirmation. Auteur seulement." },
    ],
    questionsFrequentes: [{ question: "Où en est ma proposition ?", reponse: "L'étape en gras, sous le titre, est l'étape en cours." }],
    sourceDonnees: ["Propositions, supports et historique (formation_propositions, formation_supports, formation_historique)"],
    droitsAcces: [
      { profil: "Auteur", acces: "Lecture, modification en brouillon ou à compléter, dépôt des supports, retrait." },
      { profil: "Manager", acces: "Première validation." },
      { profil: "Équipe formation (responsable, gestionnaire)", acces: "Seconde validation, contrôle et publication." },
    ],
    motsCles: ["détail proposition", "supports", "livrer", "publier", "retirer", "correction"],
    visite: [
      { cible: "formation-proposition-entete", titre: "L'avancement", texte: "Le statut et les 5 étapes du circuit, de la validation du manager à la publication." },
      { cible: "formation-proposition-decision", titre: "Votre décision", texte: "Un commentaire est exigé pour un refus, un complément ou une correction." },
      { cible: "formation-proposition-contenu", titre: "Le contenu proposé", texte: "Compétence, objectifs, public, durée et plan. L'auteur peut les modifier en brouillon ou si un complément est demandé." },
      { cible: "formation-proposition-supports", titre: "Les supports", texte: "Pendant la réalisation, l'auteur dépose ici ses fichiers, puis livre le contenu pour contrôle." },
    ],
  },
  {
    id: "formation-equipe",
    module: "Formation",
    onglet: "Mon équipe",
    chemin: "Formation > Mon équipe",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["manager"],
    objectif: "Voir les demandes d'inscription de vos collaborateurs directs.",
    prerequis: ["Encadrer au moins un salarié présent."],
    etapesProcess: [{ titre: "Donner suite à une demande", etapes: ["Repérez la demande et son statut.", "Ouvrez « Besoins », puis « À valider » pour la traiter."] }],
    reglesEtBlocages: ["Écran de consultation : la validation se fait dans « Besoins ».", "L'ouverture de cet écran est tracée au journal des consultations."],
    actionsDisponibles: [{ libelle: "Titre d'une formation", effet: "Ouvre sa fiche au catalogue." }],
    questionsFrequentes: [{ question: "Quelle différence avec « Suivi > Mon équipe » ?", reponse: "Ici, les demandes d'inscription. Dans « Suivi », les formations acceptées, leurs dates et leur coût." }],
    sourceDonnees: ["Demandes d'inscription (formation_demandes_inscription)", "Table centrale des salariés (collaborateurs)"],
    droitsAcces: [{ profil: "Manager", acces: "Demandes de ses collaborateurs directs, en lecture." }],
    motsCles: ["mon équipe", "demandes", "inscription", "manager"],
    visite: [{ cible: "formation-equipe-demandes", titre: "Les demandes de votre équipe", texte: "Les demandes d'inscription de vos collaborateurs directs, avec leur statut. Elles se valident dans « Besoins », rubrique « À valider »." }],
    annonce: { sur: "formation-propositions", cible: "formation-onglet-equipe", titre: "Mon équipe", texte: `Les demandes d'inscription de vos collaborateurs directs. ${RELANCER}` },
  },
  {
    id: "formation-gestion-formations",
    module: "Formation",
    onglet: "Gestion > Formations",
    chemin: "Formation > Gestion > Formations",
    adresse: "/formation?onglet=gestion&vue=formations",
    rolesAutorises: TOUS,
    droits: ["gestion"],
    objectif: "Gérer toutes les formations, quel que soit leur statut.",
    prerequis: ["Appartenir à l'équipe formation (responsable ou gestionnaire)."],
    etapesProcess: [{ titre: "Créer une formation", etapes: ["Cliquez sur « Nouvelle formation ».", "Remplissez la fiche et enregistrez : elle est créée en brouillon.", "Ajoutez ses sessions.", "Cliquez sur « Publier »."] }],
    reglesEtBlocages: ["Une formation n'apparaît au catalogue qu'au statut « Publiée ».", "L'export contient tout le catalogue, sans tenir compte du filtre de statut."],
    actionsDisponibles: [
      { libelle: "Nouvelle formation", effet: "Ouvre une fiche vide. Rien n'est créé avant l'enregistrement." },
      { libelle: "Exporter (Excel), Exporter (CSV)", effet: "Téléchargent le catalogue." },
      { libelle: "Filtres par statut", effet: "Limitent la liste au statut choisi." },
    ],
    questionsFrequentes: [{ question: "Comment modifier une formation publiée ?", reponse: "Cliquez sur son titre dans cette liste : la fiche s'ouvre en modification." }],
    sourceDonnees: ["Formations et sessions (formation_formations, formation_sessions)"],
    droitsAcces: [{ profil: "Équipe formation (responsable, gestionnaire)", acces: "Lecture et modification de toutes les formations." }],
    motsCles: ["gestion", "formations", "nouvelle formation", "brouillon", "publiée", "export catalogue"],
    visite: [
      { cible: "formation-gestion-vues", titre: "Les écrans de gestion", texte: "Formations, demandes transmises, propositions, listes et journal des consultations : réservés à l'équipe formation." },
      { cible: "formation-gestion-actions", titre: "Créer et exporter", texte: "« Nouvelle formation » ouvre une fiche vide, créée en brouillon à l'enregistrement. L'export télécharge le catalogue." },
      { cible: "formation-gestion-statuts", titre: "Filtrer par statut", texte: "Brouillon, Publiée, Suspendue ou Archivée. Seules les formations publiées sont visibles au catalogue." },
      { cible: "formation-gestion-liste", titre: "Modifier une formation", texte: "Cliquez sur un titre pour modifier la fiche, gérer ses sessions ou changer son statut." },
    ],
  },
  {
    id: "formation-gestion-edition",
    module: "Formation",
    onglet: "Gestion > Formations > fiche ou nouvelle formation",
    chemin: "Formation > Gestion > Formations > titre d'une formation, ou « Nouvelle formation »",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["gestion"],
    objectif: "Renseigner une formation, ses sessions et son statut.",
    prerequis: ["Les thèmes, organismes et langues utiles doivent exister dans « Listes paramétrables »."],
    etapesProcess: [
      { titre: "Publier une formation", etapes: ["Complétez les champs signalés comme manquants et enregistrez.", "En haut de la fiche, cliquez sur « Publier »."] },
      { titre: "Ajouter une session", etapes: ["Ouvrez « Ajouter une session ».", "Saisissez le début, les places et un lieu ou un lien de connexion.", "Cliquez sur « Ajouter la session »."] },
      { titre: "Annuler une session", etapes: ["Ouvrez « Modifier ou annuler » sur la session.", "Choisissez le motif, cliquez sur « Annuler la session », puis confirmez."] },
    ],
    reglesEtBlocages: [
      "Pour publier : thème, durée, description, public cible, et organisme (externe) ou formateur (interne).",
      "Une formation certifiante exige l'intitulé de la certification et l'organisme certificateur.",
      "Motif obligatoire pour suspendre ou archiver.",
      "Session : lieu ou lien commençant par https://, et 1 à 500 places.",
      "Une formation archivée ne se modifie plus : remettez-la d'abord en brouillon.",
    ],
    actionsDisponibles: [
      { libelle: "Publier, Suspendre, Archiver, Remettre en brouillon", effet: "Changent le statut aussitôt, et la visibilité au catalogue." },
      { libelle: "Enregistrer la session", effet: "Modifie la session et prévient les personnes positionnées." },
      { libelle: "Annuler la session", effet: "Annule la session et prévient les personnes positionnées, après confirmation." },
      { libelle: "Voir la fiche comme un salarié", effet: "Ouvre la fiche publiée au catalogue." },
    ],
    questionsFrequentes: [{ question: "Pourquoi la publication est-elle refusée ?", reponse: "Un champ obligatoire manque : le message s'affiche sous chaque champ concerné." }],
    sourceDonnees: ["Formations, sessions et historique (formation_formations, formation_sessions, formation_historique)", "Listes paramétrables (formation_listes)"],
    droitsAcces: [{ profil: "Équipe formation (responsable, gestionnaire)", acces: "Lecture et modification." }],
    motsCles: ["publier", "suspendre", "archiver", "session", "places", "certification", "annuler une session"],
    visite: [
      { cible: "formation-edition-statut", titre: "Le statut", texte: "Publiez, suspendez ou archivez la formation. Un motif est exigé pour suspendre ou archiver." },
      { cible: "formation-edition-fiche", titre: "La fiche", texte: "Les champs marqués d'un astérisque sont nécessaires à la publication. Un brouillon peut rester incomplet." },
      { cible: "formation-edition-sessions", titre: "Les sessions", texte: "Dates, places, lieu ou lien. Modifier ou annuler une session prévient les personnes positionnées." },
    ],
  },
  {
    id: "formation-gestion-demandes",
    module: "Formation",
    onglet: "Gestion > Demandes transmises",
    chemin: "Formation > Gestion > Demandes transmises",
    adresse: "/formation?onglet=gestion&vue=demandes",
    rolesAutorises: TOUS,
    droits: ["gestion"],
    objectif: "Voir les demandes d'inscription en cours dans toute l'entreprise.",
    prerequis: ["Appartenir à l'équipe formation (responsable ou gestionnaire)."],
    etapesProcess: [{ titre: "Traiter une demande", etapes: ["Repérez la demande.", "Ouvrez « Besoins » puis « À valider » : elle y figure une fois validée par le manager."] }],
    reglesEtBlocages: ["Écran de consultation : chaque demande est traitée comme un besoin."],
    actionsDisponibles: [{ libelle: "Titre d'une formation", effet: "Ouvre sa fiche au catalogue." }],
    questionsFrequentes: [{ question: "Pourquoi n'y a-t-il pas de bouton de validation ici ?", reponse: "La demande a créé un besoin, qui se valide dans « Besoins »." }],
    sourceDonnees: ["Demandes d'inscription (formation_demandes_inscription)"],
    droitsAcces: [{ profil: "Équipe formation (responsable, gestionnaire)", acces: "Toutes les demandes transmises, en lecture." }],
    motsCles: ["demandes transmises", "inscriptions", "équipe formation"],
    visite: [{ cible: "formation-gestion-demandes-liste", titre: "Les demandes transmises", texte: "Toutes les demandes d'inscription en cours. Elles se valident dans l'onglet « Besoins »." }],
  },
  {
    id: "formation-gestion-propositions",
    module: "Formation",
    onglet: "Gestion > Propositions e-learning",
    chemin: "Formation > Gestion > Propositions e-learning",
    adresse: "/formation?onglet=gestion&vue=propositions",
    rolesAutorises: TOUS,
    droits: ["gestion"],
    objectif: "Suivre toutes les propositions de modules e-learning.",
    prerequis: ["Appartenir à l'équipe formation (responsable ou gestionnaire)."],
    etapesProcess: [{ titre: "Retrouver une proposition", etapes: ["Filtrez par statut.", "Cliquez sur la proposition pour l'ouvrir."] }],
    reglesEtBlocages: ["Un badge signale les propositions en retard.", "Les brouillons des salariés n'apparaissent pas."],
    actionsDisponibles: [{ libelle: "Filtres par statut", effet: "Limitent la liste au statut choisi." }],
    questionsFrequentes: [{ question: "Où décider d'une proposition ?", reponse: "Sur son détail, en cliquant sur elle." }],
    sourceDonnees: ["Propositions (formation_propositions)"],
    droitsAcces: [{ profil: "Équipe formation (responsable, gestionnaire)", acces: "Toutes les propositions." }],
    motsCles: ["suivi des propositions", "retard", "statut"],
    visite: [{ cible: "formation-gestion-propositions-liste", titre: "Le suivi des propositions", texte: "Toutes les propositions, filtrables par statut. Les retards de validation sont signalés." }],
  },
  {
    id: "formation-gestion-listes",
    module: "Formation",
    onglet: "Gestion > Listes paramétrables",
    chemin: "Formation > Gestion > Listes paramétrables",
    adresse: "/formation?onglet=gestion&vue=listes",
    rolesAutorises: TOUS,
    droits: ["gestion", "parametrage"],
    objectif: "Régler les valeurs proposées à la saisie d'une formation.",
    prerequis: ["Appartenir à l'équipe formation (responsable, gestionnaire ou paramétrage)."],
    etapesProcess: [{ titre: "Ajouter ou désactiver une valeur", etapes: ["Pour ajouter : saisissez la valeur au bas de la liste, puis cliquez sur « Ajouter ».", "Pour désactiver : choisissez « Inactive » sur la ligne, puis cliquez sur « Enregistrer »."] }],
    reglesEtBlocages: ["Une valeur se désactive ; elle ne se supprime pas.", "Les formations qui utilisent une valeur désactivée la conservent.", "Les modalités (présentiel, à distance, e-learning, mixte) sont fixes."],
    actionsDisponibles: [
      { libelle: "Ajouter", effet: "Crée la valeur, aussitôt proposée à la saisie." },
      { libelle: "Enregistrer", effet: "Renomme, active ou désactive la valeur de la ligne." },
    ],
    questionsFrequentes: [{ question: "Où régler les services et les postes ?", reponse: "Pas ici : dans le module « Paramétrage »." }],
    sourceDonnees: ["Listes paramétrables (formation_listes)"],
    droitsAcces: [{ profil: "Équipe formation (responsable, gestionnaire, paramétrage)", acces: "Lecture et modification." }],
    motsCles: ["listes", "thème", "organisme", "langue", "motif d'annulation", "désactiver"],
    visite: [{ cible: "formation-gestion-listes-bloc", titre: "Les listes paramétrables", texte: "Les valeurs proposées à la saisie d'une formation. Une valeur désactivée n'est plus proposée, mais les formations existantes la gardent." }],
  },
  {
    id: "formation-gestion-journal",
    module: "Formation",
    onglet: "Gestion > Journal des consultations",
    chemin: "Formation > Gestion > Journal des consultations",
    adresse: "/formation?onglet=gestion&vue=journal",
    rolesAutorises: TOUS,
    droits: ["gestion"],
    objectif: "Contrôler qui a consulté ou exporté les données de formation d'autres salariés.",
    prerequis: ["Appartenir à l'équipe formation (responsable ou gestionnaire)."],
    etapesProcess: [{ titre: "Vérifier un accès", etapes: ["Parcourez le journal, du plus récent au plus ancien.", "Lisez l'auteur, l'action, le salarié consulté et le détail."] }],
    reglesEtBlocages: ["Les 200 dernières lignes sont affichées.", "Une seule ligne par salarié consulté et par période de 30 minutes.", "Journal en lecture seule."],
    actionsDisponibles: [],
    questionsFrequentes: [
      { question: "La visite guidée laisse-t-elle une trace ici ?", reponse: "Non : elle n'ouvre aucun écran dont la consultation est tracée." },
      { question: "Pourquoi une ligne affiche-t-elle « Ancien salarié » ?", reponse: "L'auteur a quitté l'entreprise et ses données ont été effacées (RGPD). L'action et sa date restent. Les consultations des données d'un salarié effacé sont supprimées avec lui." },
    ],
    sourceDonnees: ["Historique (formation_historique)"],
    droitsAcces: [{ profil: "Équipe formation (responsable, gestionnaire)", acces: "Lecture." }],
    motsCles: ["journal", "consultations", "RGPD", "exports", "traçabilité"],
    visite: [{ cible: "formation-gestion-journal-bloc", titre: "Le journal des consultations", texte: "Qui a consulté ou exporté les formations, besoins ou notes d'un autre salarié. La visite guidée n'y ajoute aucune ligne." }],
  },
];

/** Étape prête à afficher. `page` : écran où elle se montre ; null : elle est visible sur tous. */
export type EtapeParcours = { cible: string; titre: string; texte: string; page: string | null; adresse: string | null };

const ouvert = (droits: DroitFiche[] | undefined, acquis: DroitFiche[]) => !droits || droits.some((d) => acquis.includes(d));
const ADRESSES = new Map(FICHES_FORMATION.map((f) => [f.id, f.adresse]));

export const fichesPour = (acquis: DroitFiche[]): FicheUtilisation[] => FICHES_FORMATION.filter((f) => ouvert(f.droits, acquis));

/** Écran que la visite n'ouvre jamais : lancée depuis lui, elle y reste. */
export const visiteSurPlace = (page: string): boolean => ADRESSES.get(page) == null;

/**
 * Étapes de la visite pour les droits du compte connecté, depuis l'écran `page`. Depuis un écran que la visite ne rouvrirait pas
 * (`visiteSurPlace`), elle ne présente que celui-ci ; ailleurs, elle parcourt tous les écrans qu'elle peut ouvrir.
 */
export function construireVisite(acquis: DroitFiche[], page: string): EtapeParcours[] {
  const surPlace = visiteSurPlace(page);
  const fiches = fichesPour(acquis);
  // Une annonce se montre sur un autre écran : il faut aussi le droit d'ouvrir celui-là.
  const accessibles = new Set(fiches.map((f) => f.id));
  return fiches.flatMap((f) => {
    const ecran = f.onglet === null ? null : f.id;
    const etapes = [
      ...(f.annonce ? [{ ...f.annonce, page: f.annonce.sur as string | null }] : []),
      ...f.visite.map((e) => ({ ...e, droits: e.droits, page: ecran })),
    ];
    return etapes
      .filter((e) => ouvert(e.droits, acquis))
      .filter((e) => e.page === null || (accessibles.has(e.page) && (surPlace ? e.page === page : ADRESSES.get(e.page) != null)))
      .map((e) => ({ cible: e.cible, titre: e.titre, texte: e.texte, page: e.page, adresse: e.page && (ADRESSES.get(e.page) ?? null) }));
  });
}
