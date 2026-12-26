/**
 * Fiches d'utilisation du module Parcours : textes de la visite guidée (`visite`) et base de l'assistant du SIRH.
 * Texte seul, sans import ni donnée personnelle. Miroir lisible : docs/FICHES_UTILISATION_PARCOURS.md, à tenir à jour avec ce fichier.
 */

export type RoleFiche = "COLLABORATEUR" | "MANAGER" | "RH_ADMIN";

/** Écrans ouverts par la visite. « Sortie » et « Intégration », en attente, sont présentées depuis la barre d'onglets. */
export const ADRESSES = { embauche: "/parcours", nouvelle: "/parcours?vue=nouvelle" } as const;
export type EcranVisite = keyof typeof ADRESSES;

export type EtapeVisite = {
  /** Valeur de l'attribut `data-tour` du bloc mis en surbrillance. */
  cible: string;
  titre: string;
  texte: string;
};

export type FicheUtilisation = {
  id: string;
  module: "Parcours";
  /** Nom de la rubrique, ou null pour la présentation générale du module. */
  onglet: string | null;
  /** Écran qui porte les étapes ; null : blocs présents sur tous les écrans, ou fiche sans visite. */
  ecran: EcranVisite | null;
  rolesAutorises: RoleFiche[];
  /** Services qui y accèdent aussi, quel que soit le profil, comme dans `menu.ts`. */
  services: string[];
  objectif: string;
  actionsPrincipales: string[];
  processEtapes: string[];
  reglesCles: string[];
  motsCles: string[];
  /** Étapes de la visite guidée, dans l'ordre ; vide si l'écran n'en a pas. */
  visite: EtapeVisite[];
};

/** Même accès pour tout le module (`exigerParcours`). */
const ACCES = { module: "Parcours" as const, rolesAutorises: ["RH_ADMIN"] as RoleFiche[], services: ["RH"] };

const FICHE_MODULE: FicheUtilisation = {
  ...ACCES,
  id: "parcours-module",
  onglet: null,
  ecran: null,
  objectif: "Préparer l'arrivée des nouveaux salariés ; regrouper bientôt leur sortie et leur intégration.",
  actionsPrincipales: [
    "Ouvrir « Embauche », « Sortie » ou « Intégration » avec les onglets en haut de la page.",
    "Lancer la « Visite guidée » en haut de la page pour découvrir ces écrans, étape par étape.",
  ],
  processEtapes: [],
  reglesCles: [
    "Accès : le service RH et les RH / Admin.",
    "« Sortie » et « Intégration » ne sont pas encore disponibles : leur contenu sera ajouté plus tard.",
    "L'onglet ouvert reste dans l'adresse : il est conservé quand on recharge la page.",
  ],
  motsCles: ["parcours", "embauche", "sortie", "intégration", "onboarding", "offboarding", "visite guidée"],
  visite: [
    {
      cible: "parcours-onglets",
      titre: "Les 3 rubriques du parcours",
      texte: "« Embauche » prépare les arrivées. « Sortie » et « Intégration » viendront plus tard : d'ici là, la date de sortie s'enregistre dans le contrat, et le lien d'activation se remet depuis « Embauche ».",
    },
  ],
};

const FICHE_EMBAUCHE: FicheUtilisation = {
  ...ACCES,
  id: "parcours-embauche",
  onglet: "Embauche",
  ecran: "embauche",
  objectif: "Suivre les candidats retenus et les arrivées, remettre à chaque nouveau salarié son lien d'activation, reporter ou annuler une embauche.",
  actionsPrincipales: [
    "Embaucher un candidat retenu avec « Préparer l'embauche », sur sa ligne.",
    "Créer un futur salarié sans candidature avec « Nouvelle embauche ».",
    "Donner l'accès avec « Créer le lien d'activation », puis « Copier le lien ».",
    "Changer la date d'arrivée avec « Reporter l'arrivée ».",
    "Renoncer à une embauche avec « Annuler l'embauche ».",
  ],
  processEtapes: [
    "Pour créer un lien d'activation : cliquez sur « Créer le lien d'activation » sur la ligne de la personne, puis sur « Copier le lien », et remettez-le-lui vous-même.",
    "Pour remplacer un lien d'activation : cliquez sur « Remplacer le lien » et confirmez. L'ancien lien ne fonctionne plus.",
    "Pour bloquer un lien d'activation : cliquez sur « Annuler le lien ».",
    "Pour reporter une arrivée : cliquez sur « Reporter l'arrivée », choisissez la date, puis « Enregistrer les dates ».",
    "Pour annuler une embauche : cliquez sur « Annuler l'embauche », puis sur « Supprimer la fiche ».",
    "Pour rattacher une candidature à une fiche existante : cliquez sur « Rattacher à une fiche existante », choisissez la fiche, puis « Rattacher ». « Détacher la candidature » corrige une erreur.",
  ],
  reglesCles: [
    "La liste reprend les candidats au statut « Recrutement finalisé » qui n'ont pas encore de fiche salarié.",
    "Une candidature ne donne qu'une seule fiche salarié, même issue d'une cooptation ou d'une fusion. Si l'embauche est annulée, le candidat revient dans la liste.",
    "Candidature refusée ou rouverte après la création de la fiche : une alerte s'affiche ; la fiche n'est jamais supprimée automatiquement.",
    "Le report change ensemble la fiche, le contrat, la fin de la période d'essai et la protection sociale.",
    "Report et annulation : jusqu'à la veille de l'arrivée. L'annulation supprime définitivement la fiche ; elle est inscrite au journal d'audit, sans nom.",
    "Le salarié choisit lui-même son mot de passe sur la page « Activer mon compte », ouverte par le lien. Personne d'autre ne le connaît.",
    "Aucun lien n'est envoyé automatiquement. Il n'est affiché qu'une fois et fonctionne une seule fois, à partir du premier jour.",
    "Le lien expire 7 jours après l'embauche, ou 7 jours après sa création si elle est plus tardive.",
    "Seul un RH / Admin peut créer, remplacer ou annuler le lien d'un Manager ou d'un RH / Admin ; le service RH gère ceux des Collaborateurs.",
    "Retour d'un ancien salarié : ajoutez sa nouvelle période dans ses contrats. Son accès reste fermé jusqu'au premier jour de cette période, puis il se reconnecte avec son ancien compte.",
  ],
  motsCles: ["candidat retenu", "recrutement finalisé", "arrivée", "reporter l'arrivée", "annuler l'embauche", "lien d'activation", "activer un compte", "premier accès", "premier mot de passe", "rattacher une candidature", "ancien salarié"],
  visite: [
    {
      cible: "parcours-candidats",
      titre: "Les candidats à embaucher",
      texte: "Les candidatures au statut « Recrutement finalisé » arrivent ici. « Préparer l'embauche » ouvre un formulaire prérempli ; « Rattacher à une fiche existante » sert si la personne a déjà une fiche.",
    },
    {
      cible: "parcours-a-venir",
      titre: "Les arrivées à venir",
      texte: "Chaque futur salarié, avec sa date d'arrivée. Jusqu'à la veille, vous pouvez la reporter ou annuler l'embauche, ce qui supprime sa fiche.",
    },
    {
      cible: "parcours-lien",
      titre: "Le lien d'activation",
      texte: "Il permet au salarié de choisir son mot de passe. Rien n'est envoyé automatiquement : copiez le lien, affiché une seule fois, et remettez-le-lui. Il fonctionne à partir du premier jour.",
    },
    {
      cible: "parcours-recentes",
      titre: "Les arrivées récentes",
      texte: "Les personnes arrivées depuis 30 jours au plus, et celles qui n'ont pas encore de compte de connexion.",
    },
    {
      cible: "parcours-nouvelle",
      titre: "Embaucher sans candidature",
      texte: "Ce bouton ouvre le même formulaire, vide, pour une personne qui n'est pas passée par le Recrutement.",
    },
  ],
};

const FICHE_NOUVELLE: FicheUtilisation = {
  ...ACCES,
  id: "parcours-nouvelle-embauche",
  onglet: "Embauche > Nouvelle embauche",
  ecran: "nouvelle",
  objectif: "Créer ensemble la fiche d'un futur salarié, son premier contrat et sa protection sociale, à partir d'une candidature ou d'un formulaire vide.",
  actionsPrincipales: ["Remplir l'identité, le contrat et le poste.", "Enregistrer avec « Créer l'embauche »."],
  processEtapes: [
    "Ouvrez « Préparer l'embauche » sur la ligne d'un candidat, ou « Nouvelle embauche ».",
    "Traitez les points signalés en haut du formulaire, puis complétez les champs obligatoires.",
    "Vérifiez les valeurs proposées par défaut : catégorie, classification, statut, cycle et temps de travail.",
    "Cliquez sur « Créer l'embauche ».",
    "Créez le lien d'activation, ou faites-le plus tard depuis la liste.",
  ],
  reglesCles: [
    "Le formulaire reprend le nom, l'e-mail personnel, le téléphone, la date de prise de poste, le poste, le service, le lieu, le contrat et le manager. Ce qui n'existe pas dans le Paramétrage est signalé et reste à choisir.",
    "Un poste proche de celui de l'offre est suggéré, jamais choisi à votre place. Un lieu est repris d'après la ville du site, s'il n'y a qu'un seul site actif dans cette ville : vérifiez-le.",
    "Hors CDI, une date de fin vide correspond à un contrat sans terme précis : un avertissement s'affiche, sans bloquer.",
    "En cas d'erreur, rien n'est enregistré. La protection sociale est créée en mutuelle et prévoyance Standard.",
    "Le matricule est attribué automatiquement, à la suite du plus élevé, et n'est jamais réutilisé.",
    "L'e-mail professionnel est proposé sous la forme prenom.nom, avec un numéro en cas d'homonyme. Il reste modifiable avant la création.",
    "Même nom et même date de naissance qu'une fiche existante : une alerte demande de confirmer, ou d'ajouter une période sur l'ancienne fiche.",
    "Seul un RH / Admin peut donner le profil Manager ou RH / Admin à la création ; le service RH crée des profils Collaborateur.",
  ],
  motsCles: ["nouvelle embauche", "nouveau salarié", "créer un salarié", "préparer l'embauche", "matricule", "e-mail professionnel", "homonyme"],
  visite: [
    {
      cible: "parcours-identite",
      titre: "L'identité",
      texte: "L'e-mail professionnel, qui sert d'identifiant, est proposé d'après le nom. L'e-mail et le téléphone personnels rejoignent le dossier personnel.",
    },
    {
      cible: "parcours-contrat",
      titre: "L'arrivée et le contrat",
      texte: "La date d'arrivée ouvre l'accès au SIRH. Hors CDI, saisissez la date de fin. Le cycle et le temps de travail sont proposés par défaut : vérifiez-les.",
    },
    {
      cible: "parcours-poste",
      titre: "Le poste et le rattachement",
      texte: "Le service, le poste et le lieu viennent des listes du Paramétrage. Un intitulé d'offre absent de ces listes est signalé en haut du formulaire.",
    },
    {
      cible: "parcours-creer",
      titre: "Créer l'embauche",
      texte: "La fiche, le premier contrat et la protection sociale sont créés ensemble, ou pas du tout. Vous pourrez ensuite créer le lien d'activation.",
    },
  ],
};

const FICHE_SORTIE: FicheUtilisation = {
  ...ACCES,
  id: "parcours-sortie",
  onglet: "Sortie",
  ecran: null,
  objectif: "Regrouper les démarches de départ d'un salarié. Rubrique pas encore disponible.",
  actionsPrincipales: ["Ouvrir les contrats avec « Ouvrir les contrats », pour enregistrer une date de sortie."],
  processEtapes: [],
  reglesCles: ["D'ici là, la date de sortie d'un salarié s'enregistre dans son contrat."],
  motsCles: ["départ", "offboarding", "sortie d'un salarié"],
  visite: [],
};

const FICHE_INTEGRATION: FicheUtilisation = {
  ...ACCES,
  id: "parcours-integration",
  onglet: "Intégration",
  ecran: null,
  objectif: "Suivre l'accueil d'un nouveau salarié. Rubrique pas encore disponible.",
  actionsPrincipales: ["Revenir aux embauches avec « Voir les embauches »."],
  processEtapes: [],
  reglesCles: ["D'ici là, le lien d'activation du nouveau salarié se remet depuis « Embauche »."],
  motsCles: ["accueil d'un salarié", "onboarding"],
  visite: [],
};

/** Toutes les fiches du module, présentation générale en tête. */
export const FICHES_PARCOURS: FicheUtilisation[] = [FICHE_MODULE, FICHE_EMBAUCHE, FICHE_NOUVELLE, FICHE_SORTIE, FICHE_INTEGRATION];

/** Étape placée sur son écran, telle que jouée par `VisiteGuidee` ; null : bloc présent sur tous les écrans. */
export type EtapeParcours = EtapeVisite & { ecran: EcranVisite | null };

/** Visite du module, la même pour tous ceux qui y ont accès. */
export const construireVisite = (): EtapeParcours[] => FICHES_PARCOURS.flatMap((f) => f.visite.map((e) => ({ ...e, ecran: f.ecran })));
