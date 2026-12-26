import { visitesPour } from "@/core/visiteGuidee/registre";

/**
 * Fiches d'utilisation du SIRH Leonida : textes de la visite guidée de l'accueil (`visite`), et base de
 * connaissances de l'assistant (`src/workflows/assistant-fiches.ts`). Texte seul, sans donnée personnelle, pour être lu tel quel par un autre outil.
 * Seul import : le registre des visites guidées des modules, lui aussi du texte seul.
 * Le détail de la GTA, des entretiens, de la paie, de l'administration du personnel, de la communication et du paramétrage se trouve dans les fiches de ces modules.
 * Miroir lisible : docs/FICHES_UTILISATION_SIRH.md, à tenir à jour avec ce fichier.
 */

export type RoleFiche = "COLLABORATEUR" | "MANAGER" | "RH_ADMIN";
export const LIBELLES_ROLE: Record<RoleFiche, string> = {
  COLLABORATEUR: "Collaborateur",
  MANAGER: "Manager",
  RH_ADMIN: "RH / Admin",
};

export type EtapeVisite = {
  /** Valeur de l'attribut `data-tour` du bloc mis en surbrillance ; null : carte centrée, sans bloc. */
  cible: string | null;
  /** `data-tour` d'un détail à entourer dans le bloc (facultatif). */
  repere?: string;
  titre: string;
  /** Texte commun, ou un texte par rôle. `{espaces}` : espaces ouverts au profil. */
  texte: string | Record<RoleFiche, string>;
  /** Propose sur la carte un accès à chaque module du registre des visites (`visitesPour`) ouvert au profil. */
  proposeVisites?: true;
};

export type Rubrique = {
  nom: string;
  description: string;
  rolesAutorises: RoleFiche[];
  /** Services qui y accèdent aussi, quel que soit le rôle (ex. RH). */
  services?: string[];
};

export type FicheSirh = {
  id: string;
  /** `SOCLE` : commun à tous les espaces ; `MODULE` : espace métier du menu. */
  type: "SOCLE" | "MODULE";
  titre: string;
  /** Adresse de la page, ou null si la fiche décrit un élément présent partout. */
  route: string | null;
  rolesAutorises: RoleFiche[];
  services?: string[];
  objectif: string;
  rubriques: Rubrique[];
  actionsPrincipales: string[];
  reglesCles: string[];
  motsCles: string[];
  /** Étapes de la visite de l'accueil, dans l'ordre ; vide si la fiche n'y figure pas. */
  visite: EtapeVisite[];
};

const TOUS: RoleFiche[] = ["COLLABORATEUR", "MANAGER", "RH_ADMIN"];
const ENCADRANTS: RoleFiche[] = ["MANAGER", "RH_ADMIN"];
const ADMIN: RoleFiche[] = ["RH_ADMIN"];
const SERVICE_RH = ["RH"];
/** RH et directeurs (service Direction). */
const RH_ET_DIRECTION = ["RH", "DIRE", "DIR"];

/* ---------------------------------------------------------------- Socle commun */

const FICHES_SOCLE: FicheSirh[] = [
  {
    id: "sirh",
    type: "SOCLE",
    titre: "Vue d'ensemble du SIRH Leonida",
    route: "/accueil",
    rolesAutorises: TOUS,
    objectif: "Réunir dans un même outil les informations et les démarches RH de l'entreprise, dans des espaces métier reliés à un socle commun.",
    rubriques: [],
    actionsPrincipales: [
      "Se connecter avec son identifiant prenom.nom ou son adresse e-mail complète.",
      "Entrer par la page d'accueil, commune à tous les profils après la connexion.",
      "Ouvrir un espace métier depuis le menu latéral, un raccourci ou les cartes de l'accueil.",
      "Suivre ses notifications et ses messages depuis n'importe quelle page.",
      "Lancer la « Visite guidée » de l'accueil, puis celle de Mon dossier, de l'Annuaire, de l'Administration du personnel, de la Communication, du Recrutement, de la GTA, des Entretiens & Performance, de la Formation, de la Paie et du Paramétrage, selon votre profil.",
    ],
    reglesCles: [
      "Base salariés unique : tous les espaces lisent l'identité, le service, le manager et la date d'entrée au même endroit. Un salarié ajouté est donc pris en compte partout.",
      "Trois rôles : Collaborateur, Manager et RH / Admin. Certains espaces s'ouvrent aussi aux salariés du service RH, quel que soit leur rôle.",
      "Le menu et l'accueil n'affichent que les espaces autorisés, et chaque page vérifie de nouveau les droits.",
      "Les notifications et la messagerie sont communes à tous les espaces.",
    ],
    motsCles: ["SIRH", "Leonida", "accueil", "espaces", "modules", "rôles", "droits", "base salariés", "visite guidée"],
    visite: [
      {
        cible: "accueil-entete",
        titre: "Bienvenue dans le SIRH Leonida",
        texte: {
          COLLABORATEUR: "Votre profil est « Collaborateur » : vous gérez vos congés, votre dossier, vos entretiens et vos échanges avec les RH. Votre service est indiqué à côté de votre profil.",
          MANAGER: "Votre profil est « Manager » : en plus de vos propres démarches, vous suivez votre équipe et traitez ses demandes. Votre service est indiqué à côté de votre profil.",
          RH_ADMIN: "Votre profil est « RH / Admin » : vous accédez à tous les espaces, du suivi des salariés au paramétrage. Votre service est indiqué à côté de votre profil.",
        },
      },
    ],
  },
  {
    id: "barre-superieure",
    type: "SOCLE",
    titre: "Barre supérieure : recherche, alertes, messagerie et thème",
    route: null,
    rolesAutorises: TOUS,
    objectif: "Ouvrir une page en quelques lettres et voir d'un coup d'œil ce qui demande une attention, depuis toutes les pages.",
    rubriques: [
      { nom: "Rechercher", description: "Ouvre la palette de commandes, aussi avec Ctrl + K (⌘ + K sur Mac) : pages autorisées et actions rapides.", rolesAutorises: TOUS },
      { nom: "Annuaire", description: "À droite de la recherche : ouvre l'annuaire des salariés.", rolesAutorises: ENCADRANTS },
      { nom: "Pastille rouge", description: "Urgence, refus ou arrêt de travail.", rolesAutorises: TOUS },
      { nom: "Pastille orange", description: "Action requise ou demande en attente.", rolesAutorises: TOUS },
      { nom: "Pastille verte", description: "Validation ou simple information.", rolesAutorises: TOUS },
      { nom: "Icône boîte mail", description: "Ouvre « Mes échanges » ; un point rouge signale un mail non lu.", rolesAutorises: TOUS },
      { nom: "Bouton soleil / lune", description: "Bascule entre le mode clair et le mode sombre.", rolesAutorises: TOUS },
    ],
    actionsPrincipales: [
      "Appuyer sur Ctrl + K, taper un mot (« congés », « bulletin », « candidatures »), choisir avec ↑ et ↓, puis Entrée pour ouvrir. Échap ou un clic à côté ferme la palette.",
      "Cliquer sur une pastille pour lister ses notifications non lues.",
      "Cliquer sur une notification : elle passe en lu et la page concernée s'ouvre.",
      "Cliquer sur l'icône boîte mail pour ouvrir « Mes échanges ».",
      "Changer de mode d'affichage avec le bouton en haut à droite.",
    ],
    reglesCles: [
      "Le chiffre d'une pastille compte les notifications non lues de cette couleur.",
      "Les mails de collègues ne passent jamais par les pastilles : seul le point rouge de la boîte mail les signale.",
      "Le mode clair ou sombre est mémorisé dans le navigateur.",
      "À l'ouverture, la palette montre les actions rapides et 7 pages principales au maximum, selon le rôle ; les autres pages apparaissent dès qu'on tape un mot (« abs », « paie », « mutuelle »). Une seule lettre propose d'abord les espaces et les pages principales qui commencent par elle.",
      "La palette de commandes ne propose que les pages ouvertes au profil, onglets et sous-onglets compris (en Formation et en Recrutement : selon l'équipe, l'encadrement et l'accès au budget) ; elle cherche dans les noms de pages et les mots-clés, jamais dans les données des salariés.",
      "« Lancer la visite guidée » n'y figure que si la page affichée en a une. La palette ne s'ouvre pas par-dessus une fenêtre déjà ouverte.",
    ],
    motsCles: ["recherche", "palette de commandes", "Ctrl + K", "raccourci clavier", "alertes", "notifications", "pastilles", "rouge", "orange", "vert", "boîte mail", "point rouge", "annuaire", "mode sombre", "mode clair", "thème"],
    visite: [
      {
        cible: "recherche",
        titre: "Rechercher une page ou une action",
        texte: "Cliquez ici ou appuyez sur Ctrl + K (⌘ + K sur Mac), puis tapez un mot : « congés », « ticket », « thème ». Les flèches choisissent, Entrée ouvre, Échap ferme.",
      },
      {
        cible: "alertes-messagerie",
        titre: "Vos alertes et votre messagerie",
        texte: "Rouge : urgence, refus ou arrêt de travail. Orange : action requise ou en attente. Vert : validation ou information. Cliquez sur une pastille pour voir ses notifications. Un point rouge sur la boîte mail signale un mail non lu.",
      },
      {
        cible: "theme",
        titre: "Mode clair ou sombre",
        texte: "Ce bouton soleil / lune change l'affichage de tout le SIRH. Votre choix est conservé sur ce navigateur.",
      },
    ],
  },
  {
    id: "assistant",
    type: "SOCLE",
    titre: "Assistant",
    route: null,
    rolesAutorises: TOUS,
    objectif: "Obtenir une réponse courte sur une démarche, un écran, un droit d'accès ou un blocage, depuis toutes les pages.",
    rubriques: [],
    actionsPrincipales: [
      "Ouvrir l'assistant avec le bouton en forme de bulle, en haut à droite, ou avec Ctrl + K puis « Poser une question à l'assistant ».",
      "Écrire sa question avec les mots de l'écran (« annuler un congé », « déposer un justificatif »), puis appuyer sur Entrée.",
      "Suivre les étapes numérotées, ou cliquer sur le nom de l'écran pour l'ouvrir.",
      "Cliquer sur une question proposée pour continuer.",
    ],
    reglesCles: [
      "L'assistant cite uniquement les fiches d'utilisation du SIRH. Si la réponse n'y est pas, il le dit et propose de poser la question au service RH : son lien ouvre un nouveau ticket, sur « Question RH / Autre demande ».",
      "Il ne parle que des écrans et des actions ouverts à votre profil : une question sur un écran réservé reçoit la même réponse qu'une question sans réponse.",
      "Il est en lecture seule : il ne consulte aucune donnée personnelle (solde, salaire, dossier) et ne fait aucune action à votre place.",
      "Chaque question est traitée seule : il ne tient pas compte de la question précédente.",
      "Les questions ne sont ni enregistrées ni envoyées à un service extérieur. La conversation disparaît au rechargement de la page.",
      "Pour la paie, il rappelle que les résultats sont une simulation pédagogique, sans valeur légale.",
    ],
    motsCles: ["assistant", "aide", "question", "comment faire", "mode d'emploi", "chatbot", "procédure", "droits"],
    visite: [
      {
        cible: "assistant",
        titre: "L'assistant",
        texte: "Une question sur une démarche, un écran ou un droit d'accès ? L'assistant répond avec les fiches d'utilisation ouvertes à votre profil, étape par étape. Il ne consulte aucune donnée personnelle et ne modifie rien.",
      },
    ],
  },
  {
    id: "menu-lateral",
    type: "SOCLE",
    titre: "Menu latéral",
    route: null,
    rolesAutorises: TOUS,
    objectif: "Passer d'un espace à l'autre depuis toutes les pages.",
    rubriques: [],
    actionsPrincipales: [
      "Activer son compte à la première connexion : utiliser le lien d'activation remis par le service RH, puis choisir son mot de passe.",
      "Cliquer sur le logo « LEONIDA PLATFORM » pour revenir à l'accueil.",
      "Cliquer sur un espace pour l'ouvrir ; ses rubriques s'affichent en onglets, en haut de page.",
      "Ouvrir « Mes échanges », en bas du menu, avec son nombre de mails non lus.",
      "Cliquer sur son nom, en bas du menu, pour ouvrir « Mon dossier » ou changer son mot de passe.",
      "Cliquer sur son nom, puis « Mes données personnelles », pour télécharger une copie de ses données en PDF ou en JSON.",
      "RH / Admin : cliquer sur son nom, puis « Mode Proxy (Tester un compte) », pour utiliser l'application avec les droits d'un autre compte. « Quitter », dans le bandeau orange, revient au sien.",
      "Se déconnecter, tout en bas.",
    ],
    reglesCles: [
      "Seuls les espaces autorisés pour le profil sont affichés.",
      "Une pastille orange sur une entrée indique le nombre d'actions à traiter ; elle additionne celles des onglets de l'espace. Celle de « Mon dossier » s'affiche sur son nom, en bas du menu.",
      "La pastille orange de « Mes échanges » signale les réponses du service RH à vos tickets ; elle ne s'ajoute pas au nombre de mails.",
      "Sur un petit écran, le menu s'affiche en haut de la page.",
      "La session se ferme après 30 minutes d'inactivité, et au plus tard 8 heures après la connexion.",
      "L'accès s'ouvre le jour de l'embauche et se ferme après le dernier jour du contrat. Avant son embauche, un futur salarié ne peut pas se connecter et n'apparaît ni dans l'effectif de l'accueil ni dans la messagerie.",
      "Le lien d'activation de votre compte fonctionne une seule fois, à partir de votre premier jour. S'il a expiré, demandez-en un nouveau au service RH.",
      "Mot de passe oublié : l'application ne permet pas encore de le réinitialiser. Prévenez le service RH.",
      "Mot de passe : 12 caractères au moins, avec une majuscule, une minuscule, un chiffre et un caractère spécial. Après 5 échecs de connexion, le compte est bloqué 15 minutes.",
      "Mode proxy : réservé au vrai compte RH / Admin. Les actions sont réelles, faites au nom du compte simulé, et tracées au nom de l'administrateur dans le journal d'audit.",
    ],
    motsCles: ["menu", "navigation", "logo", "accueil", "onglets", "pastille orange", "actions à traiter", "déconnexion", "mot de passe", "première connexion", "lien d'activation", "activer mon compte", "mot de passe oublié", "inactivité", "session", "mode proxy", "données personnelles", "RGPD"],
    visite: [
      {
        cible: "menu-lateral",
        titre: "Le menu principal",
        texte: "Tous vos espaces sont ici. Chaque espace affiche ses rubriques en onglets, en haut de page. Une pastille orange compte les actions à traiter. « Mes échanges », en bas, affiche vos mails non lus. Cliquez sur votre nom pour ouvrir « Mon dossier ». Le logo ramène à l'accueil.",
      },
    ],
  },
  {
    id: "accueil",
    type: "SOCLE",
    titre: "Page d'accueil",
    route: "/accueil",
    rolesAutorises: TOUS,
    objectif: "Retrouver ses accès favoris, ses indicateurs du jour et tous ses espaces.",
    rubriques: [
      { nom: "Mes raccourcis rapides", description: "6 accès directs au maximum, à choisir avec « Personnaliser ».", rolesAutorises: TOUS },
      { nom: "Mon tableau de bord (Collaborateur)", description: "Soldes GTA, 3 dernières demandes, collègues absents ou en télétravail aujourd'hui.", rolesAutorises: ["COLLABORATEUR"] },
      { nom: "Mon tableau de bord (Manager)", description: "Demandes GTA à valider, équipe du jour, recrutement de son périmètre et ses propres soldes.", rolesAutorises: ["MANAGER"] },
      { nom: "Mon tableau de bord (RH / Admin)", description: "Effectif actif par type de contrat, actions RH en attente, pilotage du recrutement.", rolesAutorises: ADMIN },
      { nom: "Tous les espaces SIRH", description: "Une carte par espace autorisé, plus « Mes échanges ».", rolesAutorises: TOUS },
    ],
    actionsPrincipales: [
      "Ouvrir un raccourci en un clic.",
      "Cliquer sur « Personnaliser », cocher ou décocher des raccourcis, puis « Terminer ».",
      "Revenir à la sélection d'origine avec « Réinitialiser par défaut ».",
      "Cliquer sur un indicateur du tableau de bord pour ouvrir la page concernée, quand il est cliquable.",
      "Cliquer sur la carte d'un espace pour l'ouvrir.",
      "Relancer la « Visite guidée » à tout moment, en haut de la page.",
    ],
    reglesCles: [
      "Les raccourcis sont enregistrés dans le navigateur : ils ne suivent pas le salarié sur un autre appareil.",
      "Les raccourcis proposés dépendent du rôle et du service : « Mes bulletins de paie » et « Formation » pour tous, « Gérer la paie » pour les RH / Admin, « Communication RH » pour le service RH et les RH / Admin.",
      "Les indicateurs sont relus à chaque ouverture de la page.",
      "Le motif d'absence d'un collègue n'est jamais affiché : seulement « Absent » ou « Télétravail ».",
      "La carte « Administration du personnel » ouvre une bulle avec ses onglets ; les autres cartes mènent directement à leur espace.",
      "À la fin d'une visite guidée, ou si vous la quittez, l'onglet et le sous-onglet de départ se rouvrent, puis l'écran revient en douceur à l'endroit où vous l'avez lancée.",
    ],
    motsCles: ["accueil", "raccourcis", "personnaliser", "tableau de bord", "indicateurs", "soldes", "effectif", "espaces", "bulle", "onglets"],
    visite: [
      {
        cible: "raccourcis",
        repere: "raccourcis-personnaliser",
        titre: "Mes raccourcis rapides",
        texte: "Vos accès directs, en un clic. Avec « Personnaliser », cochez ou décochez vos favoris : 6 au maximum, enregistrés sur ce navigateur.",
      },
      {
        cible: "tableau-bord",
        titre: "Mon tableau de bord",
        texte: {
          COLLABORATEUR: "L'essentiel du jour : vos soldes GTA, le statut de vos dernières demandes et les collègues absents ou en télétravail.",
          MANAGER: "L'essentiel du jour : les demandes GTA à valider, la présence de votre équipe et le suivi de vos recrutements, avec vos propres soldes.",
          RH_ADMIN: "L'essentiel du jour : l'effectif actif par type de contrat, les actions RH en attente et le pilotage du recrutement. Cliquez sur un compteur pour traiter les demandes.",
        },
      },
      {
        cible: "espaces",
        titre: "Tous les espaces SIRH",
        texte: {
          COLLABORATEUR: "Votre profil ouvre : {espaces}. Cliquez sur une carte pour ouvrir l'espace ; ses rubriques sont en haut de page.",
          MANAGER: "Votre profil ouvre : {espaces}. Cliquez sur une carte pour ouvrir l'espace ; ses rubriques sont en haut de page.",
          RH_ADMIN: "Votre profil ouvre : {espaces}. Cliquez sur « Administration du personnel » pour afficher la bulle de ses onglets. Les autres cartes ouvrent directement leur espace, avec ses rubriques en haut de page.",
        },
      },
      {
        cible: null,
        titre: "Continuez dans les espaces",
        texte: "Chacun de ces espaces a sa propre visite. Ouvrez-en un, puis cliquez sur « Visite guidée », en haut de la page.",
        proposeVisites: true,
      },
    ],
  },
  {
    id: "mes-echanges",
    type: "SOCLE",
    titre: "Mes échanges",
    route: "/mes-echanges",
    rolesAutorises: TOUS,
    objectif: "Écrire à ses collègues, relire ses notifications et poser ses questions au service RH.",
    rubriques: [
      { nom: "Boîte de réception", description: "Mails internes reçus des collègues uniquement.", rolesAutorises: TOUS },
      { nom: "Notification", description: "Messages automatiques des espaces (GTA, recrutement, documents…).", rolesAutorises: TOUS },
      { nom: "Envoyés", description: "Mails envoyés.", rolesAutorises: TOUS },
      { nom: "Corbeille", description: "Messages supprimés, conservés 30 jours en lecture seule.", rolesAutorises: TOUS },
      { nom: "Favoris", description: "Collègues à qui l'on écrit souvent.", rolesAutorises: TOUS },
      { nom: "Mes tickets", description: "Toute question au service RH, avec ou sans document, et suivi des réponses.", rolesAutorises: TOUS },
    ],
    actionsPrincipales: [
      "Écrire avec « Nouveau message » : destinataires, copie, copie cachée et pièces jointes.",
      "Répondre à un collègue, ou à tous.",
      "Ouvrir une notification, puis cliquer sur son bouton pour aller à la demande, au document ou au ticket.",
      "Poser une question au service RH avec « Nouveau ticket », dans « Mes tickets », et suivre la réponse.",
    ],
    reglesCles: [
      "On ne peut pas répondre à une notification automatique.",
      "Depuis une pastille de la barre supérieure, une notification ouvre directement la page concernée ; depuis l'onglet « Notification », elle s'affiche d'abord en lecture.",
      "Pièces jointes : 25 Mo au maximum par message.",
      "Un ticket sert à toute question RH, pas seulement à demander un document : choisissez « Question RH / Autre demande » pour une question libre. La pièce jointe est facultative.",
      "Dans « Mes tickets », un ticket sur fond orange a reçu une réponse non lue du service RH ; l'ouvrir suffit à le remettre en apparence normale.",
      "La recherche de destinataires commence à 3 caractères et ne propose que les salariés présents dans l'entreprise.",
      "La corbeille ne se vide pas à la main et n'autorise aucune réponse ; elle s'efface automatiquement après 30 jours.",
    ],
    motsCles: ["messagerie", "mail", "message", "boîte de réception", "envoyés", "favoris", "pièce jointe", "corbeille", "30 jours", "notification", "ticket", "question RH", "question libre", "autre demande"],
    visite: [],
  },
  {
    id: "mon-dossier",
    type: "SOCLE",
    titre: "Mon dossier",
    route: "/administration/mon-dossier",
    rolesAutorises: TOUS,
    objectif: "Consulter ses informations administratives et échanger ses documents avec le service RH.",
    rubriques: [
      { nom: "Informations", description: "Ses coordonnées, son contrat, son équipe et sa protection sociale.", rolesAutorises: TOUS },
      { nom: "Mes documents", description: "Synthèse du statut de chaque document, demandes du service RH et dépôts, en 3 vues.", rolesAutorises: TOUS },
    ],
    actionsPrincipales: [
      "Cliquer sur son nom, en bas du menu, puis sur « Mon dossier ».",
      "Vérifier ses informations.",
      "Dans « Mes documents », vérifier la « Synthèse », répondre au service RH dans « Demandes » et déposer un justificatif dans « Dépôts ».",
      "Lancer la « Visite guidée » en haut de la page.",
    ],
    reglesCles: [
      "Une pastille orange, sur son nom et sur « Mon dossier », signale un document demandé ou refusé.",
      "La « Synthèse » suit le dernier dépôt ou la dernière demande de chaque document : À fournir, En attente, À jour, Refusé, Expiré ou Non déposé.",
      "Dans « Mes documents », la demande ou le refus non lu est sur fond orange. Il redevient neutre dès qu'on consulte le document, qu'on commence à répondre ou qu'on clique sur « Marquer lu ».",
    ],
    motsCles: ["mon dossier", "profil", "documents", "justificatif", "mutuelle", "prévoyance", "équipe", "organigramme"],
    visite: [],
  },
  {
    id: "annuaire",
    type: "SOCLE",
    titre: "Annuaire",
    route: "/administration/annuaire",
    rolesAutorises: ENCADRANTS,
    objectif: "Rechercher un salarié et consulter sa fiche.",
    rubriques: [],
    actionsPrincipales: [
      "Cliquer sur « Annuaire », dans la barre supérieure, à droite de la recherche.",
      "Rechercher, filtrer ou trier, puis cliquer sur un salarié pour ouvrir sa fiche.",
      "Lancer la « Visite guidée » en haut de la page.",
    ],
    reglesCles: [
      "RH / Admin : tous les salariés. Manager : son dossier et ceux de son équipe directe.",
    ],
    motsCles: ["annuaire", "salarié", "collègue", "équipe", "fiche"],
    visite: [],
  },
];

/* ---------------------------------------------------------------- Espaces métier, dans l'ordre du menu */

const FICHES_MODULES: FicheSirh[] = [
  {
    id: "administration-personnel",
    type: "MODULE",
    titre: "Administration du personnel",
    route: "/administration",
    rolesAutorises: ADMIN,
    services: SERVICE_RH,
    objectif: "Rechercher un salarié une seule fois, puis gérer son dossier, ses contrats, ses absences et sa protection sociale.",
    rubriques: [
      { nom: "Dossier personnel", description: "Gérer la fiche complète d'un salarié.", rolesAutorises: ADMIN, services: SERVICE_RH },
      { nom: "Contrat", description: "Gérer les périodes de contrat d'un salarié.", rolesAutorises: ADMIN, services: SERVICE_RH },
      { nom: "Événement", description: "Consulter et corriger les absences d'un salarié, synchronisées avec la GTA.", rolesAutorises: ADMIN, services: SERVICE_RH },
      { nom: "Protection sociale", description: "Gérer la mutuelle et la prévoyance d'un salarié.", rolesAutorises: ADMIN, services: SERVICE_RH },
    ],
    actionsPrincipales: [
      "Rechercher un salarié en haut du module : N° période (facultatif), matricule, nom ou prénom.",
      "Changer d'onglet : le salarié et la période choisis restent sélectionnés.",
      "Lire le récapitulatif en haut de page : nom, matricule, date d'embauche sans coupure et, s'il y en a une, date de fin.",
      "Lancer la « Visite guidée » en haut de la page.",
    ],
    reglesCles: [
      "Date d'embauche sans coupure : début du premier contrat de la suite continue actuelle. Un départ suivi d'un retour, même d'un jour d'écart, fait repartir la date à la dernière embauche.",
      "La date de fin ne s'affiche que si le salarié en a une.",
      "Salarié sorti : sa dernière période est sélectionnée automatiquement. Le dossier personnel s'ouvre quelle que soit la période.",
      "Les événements ne comprennent pas le télétravail.",
      "Dossier personnel : le numéro de sécurité sociale et l'IBAN sont chiffrés et masqués. « Révéler » les affiche 15 secondes et laisse une trace dans le journal d'audit ; « Remplacer » permet d'en saisir un nouveau.",
    ],
    motsCles: ["dossier", "recherche salarié", "matricule", "période", "date d'embauche", "ancienneté", "contrat", "événement", "absence", "mutuelle", "prévoyance"],
    visite: [],
  },
  {
    id: "communication",
    type: "MODULE",
    titre: "Communication",
    route: "/communication",
    rolesAutorises: ADMIN,
    services: SERVICE_RH,
    objectif: "Traiter les questions et les documents des salariés.",
    rubriques: [
      { nom: "Suivi ticket", description: "Répondre aux tickets des salariés et les clôturer. Leur statut suit les réponses.", rolesAutorises: ADMIN, services: SERVICE_RH },
      { nom: "Suivi document", description: "Demander un document, puis valider ou refuser les justificatifs reçus.", rolesAutorises: ADMIN, services: SERVICE_RH },
    ],
    actionsPrincipales: [
      "Répondre à un ticket ouvert.",
      "Demander un document à un salarié.",
      "Valider un justificatif, ou le refuser en indiquant le motif.",
      "Lancer la « Visite guidée » en haut de la page.",
    ],
    reglesCles: [
      "Chacun voit les salariés dont il est RH référent ou RRH référent ; un RH / Admin peut élargir à « Tous ».",
      "Un membre des RH ne traite jamais son propre ticket : il le suit dans « Mes échanges », « Mes tickets ».",
      "Une ligne sur fond orange, avec une barre à gauche, a reçu une nouvelle action non lue. Elle redevient neutre dès qu'on ouvre le ticket ou le document, ou qu'on clique sur « Marquer lu » pour une réponse écrite sans fichier.",
    ],
    motsCles: ["tickets", "questions", "documents", "justificatifs", "validation", "refus", "RH référent"],
    visite: [],
  },
  {
    id: "vue-globale",
    type: "MODULE",
    titre: "Vue globale",
    route: "/vue-globale",
    rolesAutorises: ADMIN,
    services: SERVICE_RH,
    objectif: "Mettre à jour ou exporter les données des salariés en masse, par fichier Excel.",
    rubriques: [
      { nom: "Import en masse", description: "Choisir les colonnes d'une matrice .xlsx, puis l'importer pour mettre à jour les fiches salariés.", rolesAutorises: ADMIN, services: SERVICE_RH },
      { nom: "Export de données", description: "Choisir les informations et les salariés, puis télécharger le fichier .xlsx.", rolesAutorises: ADMIN, services: SERVICE_RH },
      { nom: "Tableau de bord", description: "Suivre 5 indicateurs RH en graphiques, les filtrer et les exporter.", rolesAutorises: ADMIN, services: SERVICE_RH },
    ],
    actionsPrincipales: [
      "Cocher les informations à mettre à jour, puis télécharger la matrice .xlsx et la remplir.",
      "Contrôler le fichier ligne par ligne avant de l'importer.",
      "Importer les lignes valides et lire le récapitulatif des erreurs.",
      "Dans « Export de données », cocher les informations, ajouter des salariés un par un ou tous les présents, puis cliquer sur « Exporter ».",
    ],
    reglesCles: [
      "Les lignes en erreur n'empêchent pas l'import des lignes valides.",
      "Le matricule est toujours dans la matrice. Seules les colonnes présentes dans le fichier sont contrôlées et modifiées ; une cellule vide ne change rien.",
      "L'IBAN et le numéro de sécurité sociale importés sont chiffrés et restent masqués à l'écran.",
      "Un export contenant l'IBAN ou le numéro de sécurité sociale les affiche en clair dans le fichier : il est inscrit au journal d'audit.",
      "L'icône « i » à côté de chaque information affiche sa description et le format attendu.",
      "La liste « Catégories », à côté du matricule, choisit les catégories affichées. Une information cochée puis masquée reste dans le fichier ; « Tout sélectionner » et « Tout désélectionner » n'agissent que sur les catégories affichées.",
    ],
    motsCles: ["import", "export", "Excel", "xlsx", "matrice", "masse", "fiches salariés"],
    visite: [],
  },
  {
    id: "tableau-bord-rh",
    type: "MODULE",
    titre: "Tableau de bord RH",
    route: "/vue-globale?onglet=tableau",
    rolesAutorises: ADMIN,
    services: RH_ET_DIRECTION,
    objectif: "Suivre les effectifs de l'entreprise avec 5 indicateurs, des filtres et des exports.",
    rubriques: [
      { nom: "Indicateur", description: "Effectif par type de contrat, pyramide des âges, répartition par service, ancienneté moyenne ou taux de précaires.", rolesAutorises: ADMIN, services: RH_ET_DIRECTION },
      { nom: "Filtres", description: "Service, type de contrat, classification, site et période.", rolesAutorises: ADMIN, services: RH_ET_DIRECTION },
      { nom: "Exporter", description: "Fichier Excel, CSV ou PDF de la vue affichée.", rolesAutorises: ADMIN, services: RH_ET_DIRECTION },
    ],
    actionsPrincipales: [
      "Choisir l'indicateur dans la liste, puis le type de graphique.",
      "Filtrer par service, contrat, classification ou site. « Au » fixe la date observée, « Du » le départ des évolutions.",
      "Copier l'adresse de la page pour partager la même vue avec un collègue qui y a accès.",
      "Cliquer sur « Excel », « CSV » ou « PDF » pour exporter la vue affichée.",
    ],
    reglesCles: [
      "Accès : les RH et les directeurs. Un manager d'un autre service n'y a pas accès, et un directeur ne voit ni l'import ni l'export de données.",
      "Aucun salaire ni nom de salarié n'apparaît dans le tableau de bord.",
      "Les filtres restent dans l'adresse : ils sont conservés quand on recharge la page, et les exports les reprennent.",
      "Le taux de précaires compte les CDD, les stages et les alternances, rapportés à l'effectif total.",
      "La pyramide des âges oppose cadres et non-cadres, par tranches de 5 ans.",
      "Dans le fichier Excel, le graphique est lié au tableau : modifier une valeur le met à jour.",
      "Le PDF contient l'image du graphique affiché ; le CSV ne contient que les données.",
      "Chaque export est inscrit au journal d'audit.",
    ],
    motsCles: ["tableau de bord", "indicateurs", "effectif", "pyramide des âges", "ancienneté", "précaires", "graphique", "statistiques", "PDF", "CSV"],
    visite: [],
  },
  {
    id: "parcours",
    type: "MODULE",
    titre: "Parcours",
    route: "/parcours",
    rolesAutorises: ADMIN,
    services: SERVICE_RH,
    objectif: "Préparer l'arrivée des nouveaux salariés ; regrouper bientôt leur sortie et leur intégration.",
    rubriques: [
      { nom: "Embauche", description: "Candidats retenus à embaucher, arrivées à venir, arrivées récentes et comptes à activer ; création d'une embauche, lien d'activation du compte, report de l'arrivée et annulation.", rolesAutorises: ADMIN, services: SERVICE_RH },
      { nom: "Sortie", description: "Section vide pour l'instant.", rolesAutorises: ADMIN, services: SERVICE_RH },
      { nom: "Intégration", description: "Section vide pour l'instant.", rolesAutorises: ADMIN, services: SERVICE_RH },
    ],
    actionsPrincipales: [
      "Ouvrir « Embauche », « Sortie » ou « Intégration » avec les onglets en haut de la page.",
      "Embaucher un candidat retenu : « Embauche », « Préparer l'embauche » sur sa ligne, compléter le formulaire prérempli, puis « Créer l'embauche ».",
      "Créer un futur salarié sans candidature : « Embauche », bouton « Nouvelle embauche », remplir l'identité, le contrat et le poste, puis « Créer l'embauche ».",
      "Changer la date d'arrivée : « Reporter l'arrivée » sur la ligne de la personne, puis « Enregistrer les dates ».",
      "Donner l'accès : « Créer le lien d'activation » sur la ligne de la personne, « Copier le lien », puis le lui remettre. « Renvoyer un lien » le remplace, « Annuler le lien » le bloque.",
      "Candidat qui a déjà une fiche : « Rattacher à une fiche existante », choisir la fiche, puis « Rattacher ». « Détacher la candidature » corrige une erreur.",
      "Renoncer à une embauche : « Annuler l'embauche », puis « Supprimer la fiche ».",
    ],
    reglesCles: [
      "Accès : le service RH et les RH / Admin.",
      "« Embauche » liste les candidats au statut « Recrutement finalisé » qui n'ont pas encore de fiche salarié.",
      "Le formulaire reprend le nom, l'e-mail personnel, le téléphone, la date de prise de poste, le poste, le service, le lieu, le contrat et le manager. Ce qui n'existe pas dans le Paramétrage est signalé et reste à choisir.",
      "Une candidature ne donne qu'une seule fiche salarié, même issue d'une cooptation ou d'une fusion. Si l'embauche est annulée, le candidat revient dans la liste.",
      "Candidature refusée ou rouverte après la création de la fiche : une alerte s'affiche dans « Embauche » ; la fiche n'est jamais supprimée automatiquement.",
      "Une embauche crée ensemble la fiche, le premier contrat et la protection sociale (mutuelle et prévoyance Standard). En cas d'erreur, rien n'est enregistré.",
      "Le matricule est attribué automatiquement, à la suite du plus élevé, et n'est jamais réutilisé.",
      "L'e-mail professionnel est proposé sous la forme prenom.nom, avec un numéro en cas d'homonyme. Il reste modifiable avant la création.",
      "Même nom et même date de naissance qu'une fiche existante : une alerte demande de confirmer, ou d'ajouter une période sur l'ancienne fiche.",
      "Le report change ensemble la fiche, le contrat, la fin de la période d'essai et la protection sociale.",
      "Report et annulation : jusqu'à la veille de l'arrivée. L'annulation supprime définitivement la fiche.",
      "Seul un RH / Admin peut donner le profil Manager ou RH / Admin à la création ; le service RH crée des profils Collaborateur.",
      "Le salarié choisit lui-même son mot de passe sur la page « Activer mon compte », ouverte par le lien. Personne d'autre ne le connaît.",
      "Le lien fonctionne une seule fois, à partir du premier jour. Il expire 7 jours après l'embauche, ou 7 jours après sa création si elle est plus tardive. Il n'est affiché qu'une fois.",
      "Seul un RH / Admin peut créer, renvoyer ou annuler le lien d'un Manager ou d'un RH / Admin ; le service RH gère ceux des Collaborateurs.",
      "Retour d'un ancien salarié : ajoutez sa nouvelle période dans ses contrats. Son accès reste fermé jusqu'au premier jour de cette période, puis il se reconnecte avec son ancien compte.",
      "« Sortie » et « Intégration » sont vides pour l'instant : leur contenu sera ajouté plus tard.",
      "L'onglet ouvert reste dans l'adresse : il est conservé quand on recharge la page.",
    ],
    motsCles: ["parcours", "embauche", "sortie", "intégration", "onboarding", "offboarding", "matricule", "nouvelle embauche", "nouveau salarié", "créer un salarié", "reporter l'arrivée", "annuler l'embauche", "candidat retenu", "recrutement finalisé", "préparer l'embauche", "lien d'activation", "activer un compte", "premier accès", "premier mot de passe", "rattacher une candidature", "ancien salarié"],
    visite: [],
  },
  {
    id: "recrutement",
    type: "MODULE",
    titre: "Recrutement",
    route: "/recrutement",
    rolesAutorises: TOUS,
    objectif: "Coopter un talent, demander un recrutement et suivre les candidatures.",
    rubriques: [
      { nom: "Cooptation", description: "Offres à coopter et suivi de ses cooptations.", rolesAutorises: TOUS },
      { nom: "Besoin et Mon équipe", description: "Exprimer un besoin de recrutement et suivre les demandes de son équipe.", rolesAutorises: ["MANAGER"] },
      { nom: "Pilotage recrutement", description: "Demandes, offres, candidatures et indicateurs, pour les membres de l'équipe recrutement.", rolesAutorises: TOUS },
    ],
    actionsPrincipales: [
      "Recommander une personne sur une offre ouverte, puis suivre sa cooptation.",
      "Manager : créer une demande de recrutement.",
      "Équipe recrutement : traiter les demandes, publier les offres et faire avancer les candidatures.",
      "Équipe recrutement : consigner l'origine des données et l'information du candidat, et exporter ses données.",
      "Lancer la « Visite guidée » en haut de la page.",
    ],
    reglesCles: [
      "Le pilotage est réservé aux membres désignés de l'équipe recrutement : le rôle RH / Admin ne suffit pas.",
      "La personne cooptée doit être informée avant l'envoi de sa candidature.",
      "Une décision finale est toujours validée par une personne, dont le nom est conservé (RGPD, art. 22). Les candidatures sans contact depuis la durée de conservation réglée sont anonymisées.",
    ],
    motsCles: ["recrutement", "cooptation", "coopter", "offre", "candidature", "besoin", "pilotage", "prime", "RGPD"],
    visite: [],
  },
  {
    id: "gta",
    type: "MODULE",
    titre: "GTA",
    route: "/gta",
    rolesAutorises: TOUS,
    objectif: "Gérer les temps et les activités : congés, repos, télétravail, heures supplémentaires et compteurs.",
    rubriques: [
      { nom: "Espace Utilisateur", description: "Compteurs CP, RTT ou JDR, récupération et CET, planning interactif et demandes.", rolesAutorises: TOUS },
      { nom: "Espace Expert", description: "Validation des demandes, planning d'équipe et variables du mois.", rolesAutorises: ENCADRANTS },
      { nom: "Infos utiles", description: "Règles du temps de travail, des repos et des absences.", rolesAutorises: TOUS },
    ],
    actionsPrincipales: [
      "Cliquer sur un jour libre du planning pour poser une demande.",
      "Suivre ses soldes et le statut de ses demandes.",
      "Manager et RH : valider ou refuser les demandes, puis contrôler les variables du mois.",
      "Lancer la « Visite guidée » en haut de la page.",
    ],
    reglesCles: [
      "Un manager ne voit que ses subordonnés directs ; les RH / Admin voient toute l'entreprise.",
      "Les compteurs affichés dépendent du contrat et du cycle de travail.",
      "Le solde n'est débité qu'à la validation de la demande.",
    ],
    motsCles: ["GTA", "congés", "CP", "RTT", "JDR", "récupération", "CET", "télétravail", "planning", "validation", "variables"],
    visite: [],
  },
  {
    id: "entretiens",
    type: "MODULE",
    titre: "Entretiens & Performance",
    route: "/entretiens",
    rolesAutorises: TOUS,
    objectif: "Préparer, mener et signer les entretiens, puis suivre les objectifs et les talents.",
    rubriques: [
      { nom: "Mes entretiens", description: "Ses entretiens en cours et passés.", rolesAutorises: TOUS },
      { nom: "Mon équipe", description: "Entretiens à mener, pour les managers et les évaluateurs désignés.", rolesAutorises: TOUS },
      { nom: "Campagnes", description: "Lancer et suivre les campagnes d'entretiens.", rolesAutorises: ADMIN },
      { nom: "9-box & Talents", description: "Situer les salariés selon leur performance et leur potentiel.", rolesAutorises: ADMIN },
    ],
    actionsPrincipales: [
      "Compléter et valider son entretien.",
      "Évaluateur : remplir l'entretien, le soumettre au collaborateur, puis le finaliser.",
      "RH / Admin : créer une campagne et relancer les participants.",
      "Lancer la « Visite guidée » en haut de la page.",
    ],
    reglesCles: [
      "« Mon équipe » ne s'affiche que pour un salarié qui encadre ou évalue quelqu'un, et pour les RH / Admin.",
      "Un entretien signé par les deux parties est verrouillé.",
      "Seuls les RH / Admin voient le potentiel et la matrice 9-box.",
    ],
    motsCles: ["entretien", "évaluation", "performance", "campagne", "objectifs", "compétences", "9-box", "talents", "signature"],
    visite: [],
  },
  {
    id: "formation",
    type: "MODULE",
    titre: "Formation",
    route: "/formation",
    rolesAutorises: TOUS,
    objectif: "Catalogue, besoins, suivi et budget de la formation, et référentiel de compétences de l’entreprise.",
    rubriques: [
      { nom: "Catalogue", description: "Formations publiées (cartes ou liste, recherche, filtres, tri), fiche détaillée, demande d’inscription et souhaits.", rolesAutorises: TOUS },
      { nom: "Mes demandes", description: "Demandes d’inscription et souhaits, avec leur statut daté.", rolesAutorises: TOUS },
      { nom: "Mes formations / Suivi", description: "Formations planifiées, en cours et terminées avec justificatifs ; vue « Mon équipe » filtrable et jauge budgétaire pour le manager ; pilotage pour l’équipe formation.", rolesAutorises: TOUS },
      { nom: "Besoins", description: "Besoins exprimés par le manager ou les RH, double validation manager puis RH, filtres (service, manager, statut, priorité, période, compétence, source).", rolesAutorises: ["MANAGER", "RH_ADMIN"] },
      { nom: "Budget", description: "Enveloppes par équipe, consommé, consolidation filtrable et exports ; alerte à 80 %, dérogation RH au-delà de 100 %.", rolesAutorises: ["MANAGER", "RH_ADMIN"] },
      { nom: "Compétences", description: "Mes compétences et auto-évaluation ; tableau salariés × compétences, cartographie, radar, analyses, validations et référentiel (familles, échelle, niveaux attendus).", rolesAutorises: TOUS },
      { nom: "Propositions e-learning", description: "Modules proposés par les salariés experts, validés par le manager puis les RH, réalisés puis publiés au catalogue.", rolesAutorises: TOUS },
      { nom: "Gestion", description: "Catalogue, sessions, demandes transmises, suivi des propositions, listes paramétrables et journal des consultations (équipe formation).", rolesAutorises: ["RH_ADMIN"] }
    ],
    actionsPrincipales: ["S’inscrire à une formation ou l’ajouter à ses souhaits.", "Exprimer, valider et planifier un besoin de formation.", "Suivre les formations, clôturer et joindre un justificatif.", "Consulter et faire valider ses niveaux de compétences.", "Proposer un module e-learning (salarié expert).", "Lancer la « Visite guidée » en haut de la page."],
    reglesCles: ["Droits recalculés côté serveur à chaque lecture et action ; nul ne valide sa propre demande ou proposition.", "Les coûts ne sont jamais visibles des collaborateurs ; les consultations de données d’autres salariés sont tracées.", "Paramètres « À VALIDER » configurables (paliers, délais, session complète, dérogation budgétaire)."],
    motsCles: ["formation", "catalogue", "e-learning", "inscription", "besoins", "suivi", "budget", "compétences", "niveau attendu", "cartographie", "radar"],
    visite: [],
  },
  {
    id: "paie",
    type: "MODULE",
    titre: "Paie",
    route: "/paie",
    rolesAutorises: TOUS,
    objectif: "Préparer la paie du mois, consulter ses bulletins, suivre la masse salariale et produire une DSN d'essai. Simulation pédagogique : cotisations forfaitaires, non conformes à la législation.",
    rubriques: [
      { nom: "Préparation & Variables", description: "Ouvrir un mois, saisir ou importer de la GTA les variables (heures sup, primes, absences non rémunérées), prévisualiser les bulletins, puis valider la période.", rolesAutorises: ADMIN },
      { nom: "Mes bulletins", description: "Ses bulletins des périodes validées, à consulter ou à télécharger en PDF. RH / Admin : ceux de tous les salariés, par salarié et par période.", rolesAutorises: TOUS },
      { nom: "Masse salariale", description: "Effectif payé, brut, cotisations, net et coût employeur des périodes validées, avec répartition par service et par contrat, évolution mensuelle et export CSV.", rolesAutorises: ADMIN },
      { nom: "DSN", description: "Contrôles de cohérence, génération d'un fichier DSN simplifié en mode ESSAI, historique et téléchargement.", rolesAutorises: ADMIN },
    ],
    actionsPrincipales: [
      "Consulter un bulletin ou télécharger son PDF dans « Mes bulletins ».",
      "Lancer la « Visite guidée » en haut de la page.",
      "RH / Admin : ouvrir la période du mois, puis cliquer sur « Importer depuis la GTA » et compléter les variables.",
      "RH / Admin : cliquer sur « Prévisualiser les bulletins », vérifier les montants, puis sur « Calculer et valider la période ».",
      "RH / Admin : filtrer la masse salariale par mois ou par année, service et type de contrat, puis l'exporter en CSV.",
      "RH / Admin : choisir une période validée et le type de déclaration (Normale, ou Annule et remplace), lire les contrôles, puis cliquer sur « Générer la DSN (ESSAI) ».",
    ],
    reglesCles: [
      "Simulation pédagogique (IDCC 1513) : les cotisations sont des taux forfaitaires appliqués au brut, 22 % pour la part salariale et 42 % pour la part patronale par défaut. Les bulletins n'ont aucune valeur légale.",
      "Chacun ne voit que ses propres bulletins ; seuls les RH / Admin voient ceux des autres et ouvrent les 3 autres onglets.",
      "Un bulletin n'apparaît qu'une fois la période validée. La prévisualisation n'enregistre rien.",
      "La validation est irréversible : les variables, les réglages et les bulletins du mois sont figés.",
      "L'import GTA reprend les heures sup et les absences non rémunérées validées. Il ne modifie jamais les primes et conserve une saisie manuelle différente.",
      "Les heures sup sont fermées aux salariés en forfait jours et aux stagiaires.",
      "La masse salariale et la DSN ne portent que sur les périodes validées.",
      "La DSN reste en mode ESSAI : elle n'est pas transmissible à Net-Entreprises. Le matricule y remplace le numéro de sécurité sociale.",
      "Un contrôle en erreur bloque la création du fichier DSN. Si les données d'un salarié ont changé depuis un export, son fichier n'est plus délivré : il faut générer une nouvelle DSN.",
      "Les modifications de variables, les validations de période, les générations et les téléchargements de DSN sont inscrits au journal d'audit.",
      "Les taux, montants et paliers se règlent dans « Paramétrage > Paie ».",
    ],
    motsCles: ["paie", "salaire", "bulletin", "fiche de paie", "variables", "prime", "heures supplémentaires", "net à payer", "cotisations", "masse salariale", "coût employeur", "DSN", "mode ESSAI", "IDCC 1513", "simulation pédagogique"],
    visite: [],
  },
  {
    id: "parametrage",
    type: "MODULE",
    titre: "Paramétrage",
    route: "/parametrage",
    rolesAutorises: ADMIN,
    objectif: "Régler les référentiels de l'entreprise, communs à tous les espaces.",
    rubriques: [
      { nom: "Entreprise", description: "Fiche de l'entreprise.", rolesAutorises: ADMIN },
      { nom: "GTA", description: "Cycles et horaires collectifs, majorations, jours fériés et ponts.", rolesAutorises: ADMIN },
      { nom: "Administration du personnel", description: "Services, postes, sites, types de documents, catégories de tickets, mutuelle et prévoyance.", rolesAutorises: ADMIN },
      { nom: "Entretiens & Performance", description: "Compétences, échelles de notes, matrice 9-box et parcours professionnel.", rolesAutorises: ADMIN },
      { nom: "Paie", description: "Convention collective, cotisations forfaitaires, titres restaurant, transport, mutuelle, prévoyance, absences, prime d'ancienneté et paramètres DSN de la simulation de paie.", rolesAutorises: ADMIN },
      { nom: "Annuaire des accès", description: "Rôle, état du compte et double authentification de chaque salarié, événements du compte et test d'un compte (lecture seule).", rolesAutorises: ADMIN },
      { nom: "Cybersécurité", description: "Synthèse des contrôles actifs, fiche réflexe de gestion de crise, journal d'audit filtrable et exportable, garde-fous RGPD (conservation, export, effacement), double authentification de son compte.", rolesAutorises: ADMIN },
      { nom: "Historique", description: "Journal des modifications du paramétrage.", rolesAutorises: ADMIN },
    ],
    actionsPrincipales: [
      "Choisir une rubrique, modifier un réglage et l'enregistrer.",
      "Retrouver une modification dans « Historique ».",
      "Rechercher un événement de sécurité dans « Cybersécurité > Journal d'audit », puis l'exporter en CSV.",
      "Vérifier les accès d'un salarié, voir ses événements ou tester son compte dans « Annuaire des accès ».",
      "Activer la double authentification de son compte dans « Cybersécurité ».",
      "Suivre la fiche réflexe en cas de cyberattaque dans « Cybersécurité > Gestion de crise ».",
      "Exporter ou effacer les données d'une personne dans « Cybersécurité > RGPD ».",
      "Lancer la « Visite guidée » en haut de la page.",
    ],
    reglesCles: [
      "Espace réservé aux RH / Admin.",
      "Un réglage modifié s'applique à tous les espaces qui l'utilisent.",
      "Paie : un réglage modifié ne change pas les périodes déjà validées.",
      "Le journal d'audit ne peut être ni modifié ni effacé, et chaque export y est inscrit.",
      "En mode proxy, le journal n'est visible que si le compte testé est lui aussi RH / Admin ; la double authentification n'y est pas modifiable.",
      "L'effacement RGPD est définitif, réservé au vrai compte RH / Admin et confirmé par mot de passe.",
    ],
    motsCles: ["paramétrage", "réglages", "entreprise", "services", "postes", "sites", "cycles", "jours fériés", "paie", "annuaire des accès", "historique", "cybersécurité", "gestion de crise", "cyberattaque", "journal d'audit", "double authentification", "2FA", "RGPD", "effacement"],
    visite: [],
  },
];

/** Toutes les fiches, socle commun en tête. */
export const FICHES_SIRH: FicheSirh[] = [...FICHES_SOCLE, ...FICHES_MODULES];

/** Fiches utiles au profil connecté, limitées aux rubriques qu'il peut ouvrir (mêmes règles que le menu). */
export function fichesPour(role: RoleFiche, service?: string): FicheSirh[] {
  const ouverte = (x: { rolesAutorises: RoleFiche[]; services?: string[] }) =>
    x.rolesAutorises.includes(role) || (service !== undefined && (x.services ?? []).includes(service));
  return FICHES_SIRH.filter(ouverte).map((f) => ({ ...f, rubriques: f.rubriques.filter(ouverte) }));
}

/** Étape prête à afficher : texte du rôle choisi, et accès directs proposés sur la carte. */
export type EtapeParcours = Omit<EtapeVisite, "texte" | "proposeVisites"> & { texte: string; liens?: { libelle: string; href: string }[] };

/** Visite de l'accueil pour le profil connecté. Les blocs absents de la page sont écartés au lancement. */
export function construireVisite(role: RoleFiche, service?: string): EtapeParcours[] {
  const fiches = fichesPour(role, service);
  const espaces = fiches.filter((f) => f.type === "MODULE").map((f) => f.titre).join(", ");
  const modules = visitesPour(role, service);
  return fiches.flatMap((f) =>
    f.visite.map(({ proposeVisites, texte, ...e }) => ({
      ...e,
      texte: (typeof texte === "string" ? texte : texte[role]).replace("{espaces}", espaces),
      liens: proposeVisites && modules.map((m) => ({ libelle: m.label, href: m.href })),
    })),
  );
}
