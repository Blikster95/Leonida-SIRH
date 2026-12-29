/**
 * Fiches d'utilisation du module Parcours : textes de la visite guidée (`visite`) et base de l'assistant du SIRH.
 * Texte seul, sans import ni donnée personnelle. Miroir lisible : docs/FICHES_UTILISATION_PARCOURS.md, à tenir à jour avec ce fichier.
 */

export type RoleFiche = "COLLABORATEUR" | "MANAGER" | "RH_ADMIN";

/** Écrans ouverts par la visite. La fiche d'un salarié (« Intégration », `&salarie=`) n'est jamais ouverte : elle dépend d'une personne. */
export const ADRESSES = {
  embauche: "/parcours",
  nouvelle: "/parcours?vue=nouvelle",
  sortie: "/parcours?onglet=sortie",
  sorties: "/parcours?onglet=sortie&sous=en-cours",
  sortis: "/parcours?onglet=sortie&sous=sortis",
  integration: "/parcours?onglet=integration",
} as const;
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
  objectif: "Préparer l'arrivée des nouveaux salariés, suivre leur intégration et enregistrer leur sortie.",
  actionsPrincipales: [
    "Ouvrir « Embauche », « Sortie » ou « Intégration » avec les onglets en haut de la page.",
    "Lancer la « Visite guidée » en haut de la page pour découvrir ces écrans, étape par étape.",
  ],
  processEtapes: [],
  reglesCles: [
    "Accès : le service RH et les RH / Admin.",
    "« Intégration » suit la checklist d'arrivée, la journée d'intégration et les entretiens de période d'essai.",
    "L'onglet ouvert reste dans l'adresse : il est conservé quand on recharge la page.",
  ],
  motsCles: ["parcours", "embauche", "sortie", "intégration", "onboarding", "offboarding", "visite guidée"],
  visite: [
    {
      cible: "parcours-onglets",
      titre: "Les 3 rubriques du parcours",
      texte: "« Embauche » prépare les arrivées, « Sortie » enregistre les départs, « Intégration » suit la période d'essai et le matériel remis.",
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
    "Le report change ensemble la fiche, le contrat, la fin de la période d'essai, la protection sociale et les entretiens. Une date d'ancienneté égale à l'arrivée la suit.",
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
  actionsPrincipales: ["Remplir l'identité, le contrat, le poste et la protection sociale.", "Enregistrer avec « Créer l'embauche ».", "Produire le PDF du contrat avec « Générer le contrat de travail », pour un CDI ou un CDD."],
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
    "Date d'ancienneté : égale à la date d'arrivée par défaut, modifiable pour une reprise d'ancienneté. Elle est écrite dans la date d'ancienneté manuelle du contrat, et ne peut pas suivre l'arrivée.",
    "Période d'essai calculée : en CDI, 2 mois (employé), 3 mois (TAM) ou 4 mois (cadre) ; en CDD, 1 jour par semaine de contrat, au plus 2 semaines, ou 1 mois si le contrat dépasse 6 mois ; en alternance, 45 jours ; aucune pour un stage. Une fin qui tombe un week-end, un jour férié ou une fermeture est reportée au jour ouvré suivant.",
    "En cas d'erreur, rien n'est enregistré. La mutuelle et la prévoyance sont proposées en Standard, et modifiables avant la création ; les ayants droit s'ajoutent ensuite dans l'Administration du personnel.",
    "Le matricule est attribué automatiquement, à la suite du plus élevé, et n'est jamais réutilisé.",
    "L'e-mail professionnel est proposé sous la forme prenom.nom, avec un numéro en cas d'homonyme. Il reste modifiable avant la création.",
    "Même nom et même date de naissance qu'une fiche existante : une alerte demande de confirmer, ou d'ajouter une période sur l'ancienne fiche.",
    "Seul un RH / Admin peut donner le profil Manager ou RH / Admin à la création ; le service RH crée des profils Collaborateur.",
    "Contrat de travail : proposé une fois l'embauche créée, pour un CDI ou un CDD seulement. Un CDD demande le motif du recours. Il peut aussi être généré plus tard, dans la fiche d'intégration du salarié.",
  ],
  motsCles: ["nouvelle embauche", "nouveau salarié", "créer un salarié", "préparer l'embauche", "matricule", "e-mail professionnel", "homonyme", "générer le contrat de travail"],
  visite: [
    {
      cible: "parcours-identite",
      titre: "L'identité",
      texte: "L'e-mail professionnel, qui sert d'identifiant, est proposé d'après le nom. L'e-mail et le téléphone personnels rejoignent le dossier personnel.",
    },
    {
      cible: "parcours-contrat",
      titre: "L'arrivée et le contrat",
      texte: "La date d'arrivée ouvre l'accès au SIRH ; la date d'ancienneté la reprend, sauf si vous la changez. Hors CDI, saisissez la date de fin. Le cycle et le temps de travail sont proposés par défaut : vérifiez-les.",
    },
    {
      cible: "parcours-poste",
      titre: "Le poste et le rattachement",
      texte: "Le service, le poste et le lieu viennent des listes du Paramétrage. Un intitulé d'offre absent de ces listes est signalé en haut du formulaire.",
    },
    {
      cible: "parcours-protection",
      titre: "La protection sociale",
      texte: "La mutuelle et la prévoyance, à partir de l'arrivée. Le régime Standard est proposé ; une non-adhésion demande un motif.",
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
  onglet: "Sortie > Fin de contrat",
  ecran: "sortie",
  objectif: "Enregistrer la fin de contrat d'un salarié : le motif, la date et ses effets dans le contrat et la GTA.",
  actionsPrincipales: [
    "Enregistrer un départ avec « Effectuer une fin de contrat ».",
  ],
  processEtapes: [
    "Cliquez sur « Effectuer une fin de contrat ».",
    "Commencez à taper le nom, le prénom ou le matricule du salarié, puis cliquez sur sa ligne. La liste reste vide tant que rien n'est saisi.",
    "Choisissez le motif de sortie et la date de fin de contrat, qui est le dernier jour.",
    "Cliquez sur « Enregistrer la sortie ».",
  ],
  reglesCles: [
    "Motifs : licenciement, rupture conventionnelle, fin de période d'essai, démission, rupture anticipée, départ à la retraite, mise à la retraite et décès. « Rupture anticipée » n'est proposée que si le contrat a déjà une date de fin prévue.",
    "Ne sont pas proposés : les salariés déjà sortis, ceux qui ont déjà une date de sortie, ceux qui ne sont pas encore arrivés et ceux sans contrat enregistré, comme les freelances.",
    "CDD et alternance (apprentissage, professionnalisation) : ils restent proposés malgré leur date de fin, pour une rupture anticipée. La nouvelle date doit être plus tôt.",
    "La date est écrite ensemble dans le contrat et dans la fiche du salarié. En cas d'erreur, rien n'est enregistré. L'accès se ferme le lendemain du dernier jour.",
    "Licenciement, rupture conventionnelle et démission : « Préavis en cours » est posé dans la GTA, du jour de la saisie à la date de fin incluse. Le salarié et son manager le voient ; ses collègues, non.",
    "Le certificat de travail est généré en PDF dès l'enregistrement, avec vous comme signataire, et rangé dans « Mon dossier > Mes documents » du salarié. Le passage sur la portabilité de la mutuelle et de la prévoyance n'y figure pas en cas de démission, de retraite ou de décès, ni sans adhésion à la date de sortie.",
    "CDD et alternance qui arrivent à leur terme : le certificat de travail est déposé automatiquement 7 jours avant la fin, sans rien saisir ici. Il est retiré si le contrat est renouvelé ou prolongé.",
    "Une date déjà passée rend la sortie effective aussitôt : aucun préavis n'est posé, et elle ne s'annule plus ici.",
    "L'enregistrement est inscrit au journal d'audit, sans nom ni motif.",
  ],
  motsCles: ["départ", "offboarding", "sortie d'un salarié", "fin de contrat", "licenciement", "rupture conventionnelle", "démission", "rupture anticipée", "retraite", "décès", "période d'essai", "préavis", "certificat de travail", "portabilité"],
  visite: [
    {
      cible: "parcours-sortie-bouton",
      titre: "Enregistrer un départ",
      texte: "Ce bouton ouvre le formulaire : le salarié, le motif et le dernier jour. La date est écrite dans son contrat, et le préavis dans la GTA si le motif en ouvre un.",
    },
  ],
};

const FICHE_SORTIES: FicheUtilisation = {
  ...ACCES,
  id: "parcours-sorties-en-cours",
  onglet: "Sortie > Sortie en cours",
  ecran: "sorties",
  objectif: "Suivre les départs enregistrés, par mois ou par année, et annuler une sortie avant le dernier jour.",
  actionsPrincipales: [
    "Filtrer par année, puis par mois ou « Toute l'année ».",
    "Revenir sur un départ avec « Annuler la sortie ».",
  ],
  processEtapes: [
    "Pour annuler la sortie d'un salarié : cliquez sur « Annuler la sortie » sur sa ligne, puis confirmez.",
    "Pour voir les départs d'un mois : choisissez l'année, puis le mois. Le nombre de sorties est indiqué entre parenthèses.",
  ],
  reglesCles: [
    "Statuts : « En cours » jusqu'au dernier jour inclus, puis « Effective » : le salarié passe alors dans « Salarié sortie ». « Annulée » après une annulation.",
    "Une sortie effective ne s'annule plus : le serveur refuse la demande.",
    "L'annulation retire la date de fin du contrat et de la fiche, ou rétablit la date d'origine d'un CDD ou d'une alternance. Elle supprime aussi le « Préavis en cours » de la GTA, retire le certificat de travail des documents du salarié et s'inscrit au journal d'audit.",
    "La date affichée est celle du contrat : si elle y a été modifiée depuis, la date saisie ici est rappelée en dessous.",
    "Si un nouveau contrat a été ajouté après la sortie, corrigez les dates dans les contrats.",
  ],
  motsCles: ["sortie en cours", "annuler la sortie", "départs du mois", "sorties prévues", "sortie effective"],
  visite: [
    {
      cible: "parcours-sorties-filtre",
      titre: "Choisir la période",
      texte: "Une année, puis un mois ou « Toute l'année ». Le nombre de sorties est indiqué à côté de chaque choix.",
    },
    {
      cible: "parcours-sorties-liste",
      titre: "Les sorties en cours",
      texte: "Le motif, la date de saisie, la date de fin et le statut de chaque départ. « Annuler la sortie » reste possible jusqu'au dernier jour.",
    },
  ],
};

const FICHE_SORTIS: FicheUtilisation = {
  ...ACCES,
  id: "parcours-salaries-sortis",
  onglet: "Sortie > Salarié sortie",
  ecran: "sortis",
  objectif: "Consulter les salariés déjà sortis, par mois ou par année de départ.",
  actionsPrincipales: [
    "Filtrer par année, puis par mois ou « Toute l'année ».",
  ],
  processEtapes: [
    "Pour retrouver les salariés sortis un mois donné : choisissez l'année, puis le mois. Le nombre de sorties est indiqué entre parenthèses.",
  ],
  reglesCles: [
    "La liste ne contient que les salariés dont la date de fin de contrat est dépassée, sans bouton d'annulation.",
    "« Non renseigné » : le départ a été saisi directement dans le contrat, sans passer par « Effectuer une fin de contrat ».",
    "Un salarié sorti depuis plus de 3 ans n'apparaît plus : son dossier est supprimé automatiquement.",
  ],
  motsCles: ["salarié sortie", "salariés sortis", "anciens salariés", "sortie effective", "départs passés"],
  visite: [
    {
      cible: "parcours-sortis-liste",
      titre: "Les salariés déjà sortis",
      texte: "Même tableau et même filtre, pour les départs dont la date est dépassée. Une sortie effective ne peut plus être annulée.",
    },
  ],
};

const FICHE_INTEGRATION: FicheUtilisation = {
  ...ACCES,
  id: "parcours-integration",
  onglet: "Intégration",
  ecran: "integration",
  objectif: "Suivre les salariés en période d'essai, renouveler celle d'un CDI et ouvrir la fiche d'intégration de chacun.",
  actionsPrincipales: [
    "Chercher un salarié par nom, prénom ou matricule.",
    "Ouvrir la fiche d'intégration d'un salarié en cliquant sur sa ligne.",
    "Prolonger l'essai d'un CDI avec « Renouveler la période d'essai ».",
    "Préparer les prochaines arrivées avec « Arrivées à venir ».",
    "Retrouver les contrats et avenants à faire signer, et les avenants de temps de travail des 3 derniers mois pas encore générés, en haut de l'onglet.",
  ],
  processEtapes: [
    "Pour renouveler une période d'essai : cliquez sur « Renouveler la période d'essai », vérifiez la nouvelle date de fin, puis cliquez sur « Renouveler ».",
    "Pour programmer les entretiens manquants : cliquez sur « Programmer les entretiens », dans le bandeau en haut de la liste ou dans la fiche du salarié.",
  ],
  reglesCles: [
    "La liste affiche 10 salariés par page, la fin d'essai la plus proche en premier.",
    "Le renouvellement n'existe que pour un CDI, une seule fois, pendant l'essai et sans départ enregistré : 4, 6 ou 8 mois au total selon la catégorie. Tout autre contrat est refusé.",
    "Le renouvellement écrit la nouvelle fin d'essai dans le contrat, reportée au jour ouvré suivant si besoin, et programme un 3e entretien.",
    "Le renouvellement suppose qu'il est prévu par la convention collective et le contrat, et que le salarié l'a accepté par écrit : vérifiez-le avant d'enregistrer.",
    "Les entretiens sont programmés dès la création de l'embauche. Pour les autres salariés, ou après un changement dans le contrat, le bandeau propose de le faire.",
  ],
  motsCles: ["accueil d'un salarié", "onboarding", "période d'essai", "renouveler la période d'essai", "fin de période d'essai", "nouvel arrivant"],
  visite: [
    {
      cible: "parcours-integration-recherche",
      titre: "Trouver un salarié",
      texte: "La liste se filtre pendant la saisie d'un nom, d'un prénom ou d'un matricule. À droite, « Arrivées à venir » permet de préparer le matériel à l'avance.",
    },
    {
      cible: "parcours-integration-liste",
      titre: "Les périodes d'essai en cours",
      texte: "La date de fin d'essai, la checklist et les entretiens de chacun. Cliquez sur une ligne pour ouvrir sa fiche ; le renouvellement n'est proposé que pour un CDI.",
    },
  ],
};

const FICHE_SUIVI: FicheUtilisation = {
  ...ACCES,
  id: "parcours-integration-suivi",
  onglet: "Intégration > Fiche d'intégration",
  ecran: null,
  objectif: "Suivre le matériel remis à un salarié, planifier sa journée d'intégration et voir où en sont ses entretiens de période d'essai.",
  actionsPrincipales: [
    "Suivre chaque élément remis : Badge, PC, Accès, Souris, Casque, EPI.",
    "Planifier la journée d'intégration.",
    "Prévenir à nouveau le manager avec « Relancer le manager ».",
    "Générer le contrat de travail ou l'avenant en PDF, puis suivre sa signature.",
  ],
  processEtapes: [
    "Pour suivre le matériel d'un nouvel arrivant : cochez « À commander », puis changez le statut en « Prêt ». Saisissez la date dans « Remis le » : l'élément passe à « Remis ».",
    "Pour planifier la journée d'intégration : choisissez la date et le créneau, puis cliquez sur « Planifier ».",
    "Pour relancer un manager : cliquez sur « Relancer le manager », sur la fiche du salarié.",
    "Pour générer un contrat de travail : dans « Contrat et avenants », cliquez sur « Générer le contrat de travail », puis sur « Ouvrir le PDF » pour le relire.",
    "Pour suivre la signature d'un contrat : cliquez sur « Marquer comme envoyé » après l'envoi, puis sur « Marquer comme reçu » au retour. Indiquez la date de signature et joignez le PDF signé.",
  ],
  reglesCles: [
    "Le salarié voit la même checklist dans « Mon dossier > Mon espace » et peut y valider ce qu'il a reçu. L'écran se met à jour tout seul.",
    "La journée d'intégration est placée dans le planning du salarié, qui reçoit une alerte verte. Elle doit tomber un jour ouvré, à partir de son arrivée.",
    "1er entretien : à la moitié de la période d'essai ; un week-end ou un jour férié le reporte au premier jour ouvré suivant.",
    "2e entretien : 14 jours avant la fin de l'essai. 3e entretien, après un renouvellement : 21 jours avant la nouvelle fin. Un jour non ouvré les avance au jour ouvré précédent.",
    "Aucun entretien pour un CDD, ni pour un stage.",
    "Chaque entretien occupe une demi-journée. Le manager reçoit une alerte orange pour valider ou changer la date ; ensuite, il entre dans le planning du salarié et les RH référents reçoivent une alerte verte.",
    "Sans manager rattaché, personne n'est prévenu : choisissez-le dans le contrat, puis relancez-le.",
    "Contrat et avenants : « En attente », puis « Envoyé pour signature », puis « Reçu / Signé ». L'envoi au salarié se fait hors du SIRH.",
    "Un document reçu est rangé dans « Mon dossier > Mes documents » du salarié, prévenu par une alerte verte. Il ne change plus ensuite. Sans fichier joint, c'est le PDF généré, sans signature, qui est rangé.",
    "Seuls le contrat d'un CDI ou d'un CDD et l'avenant de changement de temps de travail se génèrent. Personne ne génère ni ne suit son propre contrat.",
  ],
  motsCles: ["checklist", "matériel", "badge", "PC", "casque", "EPI", "à commander", "remis le", "journée d'intégration", "entretien de période d'essai", "mi-parcours", "relancer le manager", "générer un contrat", "contrat de travail", "avenant", "signature", "contrat signé"],
  visite: [
    {
      cible: "parcours-integration-checklist",
      titre: "La checklist d'arrivée",
      texte: "Le statut et la date de remise de chaque élément, puis la journée d'intégration. Le salarié voit la même liste et peut valider ce qu'il a reçu.",
    },
    {
      cible: "parcours-integration-entretiens",
      titre: "Les entretiens de période d'essai",
      texte: "Leurs dates sont calculées. Le manager les valide ou les déplace ; ils entrent ensuite dans le planning du salarié.",
    },
    {
      cible: "parcours-integration-contrat",
      titre: "Le contrat et les avenants",
      texte: "Le PDF généré à partir des modèles Word, et l'avancement de sa signature. Une fois reçu, il rejoint les documents du salarié.",
    },
  ],
};

/** Toutes les fiches du module, présentation générale en tête. */
export const FICHES_PARCOURS: FicheUtilisation[] = [FICHE_MODULE, FICHE_EMBAUCHE, FICHE_NOUVELLE, FICHE_SORTIE, FICHE_SORTIES, FICHE_SORTIS, FICHE_INTEGRATION, FICHE_SUIVI];

/** Étape placée sur son écran, telle que jouée par `VisiteGuidee` ; null : bloc présent sur tous les écrans. */
export type EtapeParcours = EtapeVisite & { ecran: EcranVisite | null };

/** Visite du module, la même pour tous ceux qui y ont accès. */
export const construireVisite = (): EtapeParcours[] => FICHES_PARCOURS.flatMap((f) => f.visite.map((e) => ({ ...e, ecran: f.ecran })));
