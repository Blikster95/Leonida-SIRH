/**
 * Fiches d'utilisation du module Paramétrage : textes de la visite guidée (`visite`), et future base de connaissances
 * d'un chatbot. Texte seul, sans import ni donnée personnelle, pour être lu tel quel par un autre outil.
 * Miroir lisible : docs/FICHES_UTILISATION_PARAMETRAGE.md, à tenir à jour avec ce fichier.
 */

export type RoleFiche = "COLLABORATEUR" | "MANAGER" | "RH_ADMIN";
export const LIBELLES_ROLE: Record<RoleFiche, string> = { COLLABORATEUR: "Collaborateur", MANAGER: "Manager", RH_ADMIN: "RH / Admin" };

/** Valeurs de `?onglet=`, dans l'ordre d'affichage. */
export type OngletVisite = "entreprise" | "gta" | "organisation" | "entretiens" | "document" | "acces" | "cybersecurite" | "historique";

export type EtapeVisite = {
  /** Valeur de l'attribut `data-tour` du bloc mis en surbrillance. */
  cible: string;
  titre: string;
  texte: string;
};

export type FicheUtilisation = {
  id: string;
  module: "Paramétrage";
  /** Nom de l'onglet, ou null pour la présentation générale du module. */
  onglet: string | null;
  /** Nom du sous-onglet, ou null pour la fiche de l'onglet entier. */
  sousOnglet: string | null;
  /** Adresse de la page décrite. */
  route: string;
  rolesAutorises: RoleFiche[];
  objectif: string;
  actionsPrincipales: string[];
  processEtapes: string[];
  reglesCles: string[];
  motsCles: string[];
  /** Étapes de la visite guidée, dans l'ordre ; vide si la page n'en a pas. */
  visite: EtapeVisite[];
};

/** Fiche d'un onglet et de ses sous-onglets, rangés par valeur de `?sous=`. */
type FicheOnglet = FicheUtilisation & { sousOnglets: Record<string, FicheUtilisation> };

const MODULE = "Paramétrage";
/** Tout le module est réservé aux RH / Admin (`donnees/droits.ts`). À modifier ici si un onglet s'ouvre à un autre profil. */
const ADMIN: RoleFiche[] = ["RH_ADMIN"];

/** Règles affichées dans le sous-onglet « RGPD » et reprises par sa fiche. */
export const RGPD = {
  exceptions: [
    "Liberté d'expression et d'information.",
    "Obligation légale : contrat de travail en cours, registre du personnel, paie, contrôle de l'URSSAF ou du fisc.",
    "Intérêt public dans le domaine de la santé, comme la médecine du travail.",
    "Archives d'intérêt public, recherche ou statistiques, si l'effacement les rend impossibles.",
    "Constatation, exercice ou défense de droits en justice : litige prud'homal, candidat qui conteste un refus.",
    "Réponse due sous un mois, même pour refuser : indiquez le motif et le droit de réclamation auprès de la CNIL.",
  ],
  sauvegardes: [
    "Les données effacées restent dans les sauvegardes Supabase jusqu'à leur remplacement ; la durée dépend de l'offre (écran Database > Backups).",
    "Dites-le à la personne, et ne restaurez jamais une sauvegarde pour consulter des données effacées.",
    "Après chaque effacement, exportez le journal d'audit et gardez-le hors de la base : une restauration ramènerait aussi le journal à une date antérieure.",
    "Après une restauration, rejouez les effacements (RGPD_ERASURE) postérieurs à la sauvegarde, avec les numéros de dossiers du journal.",
    "Les fichiers d'import et d'export restés sur un poste ne sont pas effacés par l'application : supprimez-les après usage.",
  ],
};

/** Rotation des secrets du serveur, en complément de la crise (`CRISE_CYBER`) ; procédure complète dans README.md. */
export const ROTATION_SECRETS = [
  "SESSION_SECRET : générez une nouvelle valeur, remplacez-la dans Vercel, puis redéployez. Toutes les sessions se ferment, et chaque compte avec double authentification doit être réinitialisé en base puis réactivé.",
  "ENCRYPTION_KEY : ne la remplacez jamais seule, les NIR et IBAN deviendraient illisibles. Coupez les saisies, sauvegardez la base, rechiffrez avec « npm run db:rotation-cle », changez la clé dans Vercel, puis redéployez.",
  "Gardez l'ancienne ENCRYPTION_KEY dans un coffre jusqu'à la rotation des sauvegardes chiffrées avec elle.",
  "Après une fuite, changez aussi le mot de passe de la base (DATABASE_URL) et les clés d'API Supabase.",
];

/**
 * Fiche réflexe « Gestion de crise cyber » : seule source de l'écran (`CriseCyber`) et de la fiche du chatbot.
 * Contacts et délais à revérifier régulièrement sur les sites officiels ; mettre alors `verifieLe` à jour.
 */
export const CRISE_CYBER = {
  intro:
    "En cas d'attaque : isolez les postes touchés du réseau sans les éteindre, prévenez votre responsable informatique, puis suivez cette fiche. Gardez-en une copie papier : le SIRH peut être indisponible pendant une crise.",
  etapes: [
    {
      titre: "Préparation et détection",
      actions: [
        "Avant la crise : tenez à jour l'annuaire de crise, la liste des systèmes essentiels et des sauvegardes testées.",
        "Repérez les signes : fichiers chiffrés, connexions inhabituelles, comptes bloqués, demande de rançon.",
        "Réunissez la cellule de crise : direction, informatique, RH, juridique et communication.",
        "Ouvrez un journal de crise : heure, constat, décision et auteur. L'heure de découverte fait courir les délais légaux.",
      ],
    },
    {
      titre: "Confinement",
      actions: [
        "Débranchez du réseau les machines touchées, sans les éteindre ni les réinstaller, pour garder les preuves.",
        "Isolez les sauvegardes et coupez les accès à distance suspects.",
        "Bloquez les comptes compromis et changez leurs mots de passe depuis un poste sain.",
        "Ne payez pas la rançon. Conservez les preuves et déposez plainte.",
      ],
    },
    {
      titre: "Éradication et reprise",
      actions: [
        "Trouvez la faille d'entrée, corrigez-la et supprimez tous les accès laissés par l'attaquant.",
        "Réinstallez les systèmes touchés et restaurez des sauvegardes antérieures à l'attaque, après les avoir contrôlées.",
        "Renouvelez les mots de passe et les clés d'accès.",
        "Rouvrez les services par priorité, sous surveillance renforcée.",
      ],
    },
    {
      titre: "Retour d'expérience",
      actions: [
        "Réunissez les participants et reconstituez le déroulé à partir du journal de crise.",
        "Notez ce qui a fonctionné, ce qui a manqué, et fixez des actions avec un responsable et une date.",
        "Complétez les notifications officielles et la documentation interne de l'incident.",
        "Mettez à jour les procédures et refaites un exercice.",
      ],
    },
  ],
  contacts: [
    {
      nom: "Cybermalveillance.gouv.fr et 17Cyber",
      role: "Premier réflexe pour une PME : diagnostic en ligne, conseils, mise en relation avec un prestataire et orientation pour porter plainte. En cas d'urgence, appelez le 17.",
      liens: [
        { libelle: "17cyber.gouv.fr", url: "https://17cyber.gouv.fr/" },
        { libelle: "cybermalveillance.gouv.fr", url: "https://www.cybermalveillance.gouv.fr/" },
      ],
    },
    {
      nom: "CERT-FR (ANSSI)",
      role: "Incidents des administrations et des entités réglementées (opérateurs d'importance vitale, entités NIS2). Joignable 24h/24 et 7j/7 ; depuis l'étranger, +33 9 70 83 32 18.",
      liens: [
        { libelle: "3218", url: "tel:3218" },
        { libelle: "cert-fr@ssi.gouv.fr", url: "mailto:cert-fr@ssi.gouv.fr" },
        { libelle: "cert.cyber.gouv.fr", url: "https://cert.cyber.gouv.fr/contact/" },
      ],
    },
    {
      nom: "CNIL",
      role: "À notifier si des données personnelles sont perdues, divulguées ou inaccessibles, avec un risque pour les personnes.",
      liens: [
        { libelle: "Notifier une violation", url: "https://notifications.cnil.fr/notifications/" },
        { libelle: "Aide de la CNIL", url: "https://www.cnil.fr/fr/notifier-une-violation-de-donnees-personnelles" },
      ],
    },
  ],
  delais: [
    { delai: "24 h", cadre: "NIS2 : alerte précoce", obligation: "Premier signalement d'un incident important, même incomplet. Entités soumises à NIS2 uniquement." },
    { delai: "72 h", cadre: "NIS2 : notification", obligation: "Évaluation de l'incident, de sa gravité et de ses effets. Un rapport final suit, au plus tard un mois après." },
    {
      delai: "72 h",
      cadre: "RGPD : notification à la CNIL",
      obligation: "Violation de données personnelles présentant un risque. Dossier incomplet : notifiez d'abord, complétez ensuite. Si le risque est élevé, prévenez aussi les personnes concernées.",
    },
  ],
  noteDelais:
    "Tous ces délais partent du moment où l'entreprise a connaissance de l'incident : les 72 h ne s'ajoutent pas aux 24 h. NIS2 : vérifiez auprès de l'ANSSI si l'entreprise est concernée et la date d'application en France. Toute violation de données se documente en interne, même sans notification.",
  sauvegarde: [
    { nombre: "3", texte: "copies des données" },
    { nombre: "2", texte: "supports différents" },
    { nombre: "1", texte: "copie hors ligne, conservée sur un autre site" },
  ],
  conseilSauvegarde: "La copie hors ligne échappe aux rançongiciels. Testez régulièrement la restauration : une sauvegarde jamais testée n'est pas une garantie.",
  verifieLe: "19/12/2026",
};

/** Présentation générale du module. Son étape de visite porte sur un bloc présent dans tous les onglets. */
export const FICHE_MODULE: FicheUtilisation = {
  id: "parametrage",
  module: MODULE,
  onglet: null,
  sousOnglet: null,
  route: "/parametrage",
  rolesAutorises: ADMIN,
  objectif: "Régler les référentiels de l'entreprise, communs à tous les modules, et suivre la sécurité du SIRH.",
  actionsPrincipales: [
    "Tenir à jour la fiche d'identité de l'entreprise dans « Entreprise ».",
    "Régler les cycles de travail, les majorations et les jours fériés dans « GTA ».",
    "Gérer les listes proposées dans les formulaires (services, postes, sites…) dans « Administration du personnel ».",
    "Régler les compétences, les notes, la matrice 9-box et les délais légaux dans « Entretiens & Performance ».",
    "Gérer les modèles Word des contrats, avenants et certificats de travail dans « Document ».",
    "Vérifier le rôle et le compte de chaque salarié dans « Annuaire des accès ».",
    "Contrôler la sécurité et consulter le journal d'audit dans « Cybersécurité ».",
    "Retrouver qui a modifié un réglage, et quand, dans « Historique ».",
    "Lancer la « Visite guidée » en haut de la page pour découvrir les réglages, étape par étape.",
  ],
  processEtapes: [
    "Ouvrez « Paramétrage » dans le menu, puis choisissez un onglet.",
    "Choisissez un sous-onglet si l'onglet en propose.",
    "Ajoutez ou modifiez un réglage, puis enregistrez.",
    "Vérifiez le message de confirmation ; la modification apparaît dans « Historique ».",
  ],
  reglesCles: [
    "Module réservé aux RH / Admin : tout autre profil est renvoyé vers l'accueil.",
    "Un réglage modifié s'applique à tous les modules qui l'utilisent.",
    "Dans les référentiels, un élément se désactive au lieu de se supprimer : les fiches qui l'utilisent déjà le conservent.",
    "Depuis l'onglet « Entreprise », la visite guidée parcourt tout le module ; depuis un autre onglet, elle présente cet onglet seulement.",
  ],
  motsCles: ["paramétrage", "réglages", "configuration", "référentiels", "onglets", "droits", "RH / Admin", "visite guidée"],
  visite: [
    {
      cible: "param-onglets",
      titre: "Les onglets du Paramétrage",
      texte: "Chaque onglet regroupe les réglages d'un domaine. Un réglage modifié ici s'applique à tous les modules qui l'utilisent.",
    },
  ],
};

export const FICHES_ONGLETS: Record<OngletVisite, FicheOnglet> = {
  entreprise: {
    id: "parametrage-entreprise",
    module: MODULE,
    onglet: "Entreprise",
    sousOnglet: null,
    route: "/parametrage?onglet=entreprise",
    rolesAutorises: ADMIN,
    objectif: "Tenir à jour la fiche d'identité légale et sectorielle de l'entreprise, reprise par l'ensemble des modules.",
    actionsPrincipales: [
      "Modifier l'identité légale : raison sociale, forme juridique, SIREN et SIRET.",
      "Modifier l'activité : secteur, code NAF, convention collective et typologie PME.",
      "Modifier l'adresse du siège social.",
    ],
    processEtapes: [
      "Ouvrez Paramétrage : l'onglet « Entreprise » s'affiche en premier.",
      "Modifiez les champs voulus.",
      "Cliquez sur « Enregistrer la fiche ».",
      "Si des erreurs s'affichent, corrigez les champs signalés et enregistrez de nouveau.",
    ],
    reglesCles: [
      "Tous les champs sont obligatoires.",
      "Le SIREN compte 9 chiffres et le SIRET 14 ; le SIRET commence par le SIREN.",
      "Le bouton d'enregistrement reste grisé tant que rien n'a changé.",
    ],
    motsCles: ["entreprise", "raison sociale", "forme juridique", "SIREN", "SIRET", "code NAF", "convention collective", "siège social", "adresse"],
    visite: [
      {
        cible: "param-entreprise-fiche",
        titre: "La fiche de l'entreprise",
        texte: "Identité légale, activité et siège social. Tous les champs sont obligatoires, et le SIRET doit commencer par le SIREN.",
      },
      {
        cible: "param-entreprise-enregistrer",
        titre: "Enregistrer la fiche",
        texte: "Le bouton s'active dès qu'un champ change. La modification est ensuite inscrite dans l'onglet « Historique ».",
      },
    ],
    sousOnglets: {},
  },
  gta: {
    id: "parametrage-gta",
    module: MODULE,
    onglet: "GTA",
    sousOnglet: null,
    route: "/parametrage?onglet=gta",
    rolesAutorises: ADMIN,
    objectif: "Régler les règles de la gestion des temps : cycles de travail, majorations et jours non travaillés.",
    actionsPrincipales: [
      "Gérer les cycles et les horaires dans « Cycles & Horaires collectifs ».",
      "Gérer les taux dans « Majorations heures sup ».",
      "Tenir le calendrier dans « Jours fériés & ponts ».",
    ],
    processEtapes: ["Ouvrez Paramétrage, puis « GTA ».", "Choisissez un des 3 sous-onglets.", "Modifiez le réglage et enregistrez."],
    reglesCles: ["Ces réglages alimentent les compteurs et les contrôles du module GTA."],
    motsCles: ["GTA", "temps de travail", "cycles", "majorations", "jours fériés"],
    visite: [],
    sousOnglets: {
      cycles: {
        id: "parametrage-gta-cycles",
        module: MODULE,
        onglet: "GTA",
        sousOnglet: "Cycles & Horaires collectifs",
        route: "/parametrage?onglet=gta&sous=cycles",
        rolesAutorises: ADMIN,
        objectif: "Définir les régimes horaires de l'entreprise, l'horaire affiché aux salariés, les droits RTT et le forfait annuel.",
        actionsPrincipales: [
          "Ajouter un cycle : code, libellé, heures par semaine et RTT par an.",
          "Déclarer un forfait jours et son nombre de jours travaillés par an.",
          "Renseigner l'horaire collectif, la pause déjeuner et une plage fixe de présence facultative.",
          "Désactiver un cycle qui n'est plus utilisé, en décochant « Cycle actif ».",
        ],
        processEtapes: [
          "Pour un nouveau cycle, remplissez « Ajouter un cycle », puis cliquez sur « Ajouter le cycle ».",
          "Pour un cycle existant, cliquez sur le crayon de sa carte, modifiez-le, puis cliquez sur « Enregistrer ».",
          "Contrôlez sur la carte la durée hebdomadaire, ou le nombre de JDR pour un forfait jours.",
        ],
        reglesCles: [
          "Les cycles s'appliquent aux contrats de l'Administration du personnel et aux compteurs de la GTA.",
          "Le code d'un cycle ne peut plus être modifié après sa création.",
          "Un avertissement signale un horaire dont la durée sur 5 jours diffère de celle du cycle.",
          "Les JDR d'un forfait jours ne se saisissent pas : ils sont calculés d'après le forfait annuel et les jours fériés.",
          "Modifier le forfait annuel recalcule les JDR de l'année en cours des salariés du cycle.",
        ],
        motsCles: ["cycle", "horaire collectif", "pause déjeuner", "plage fixe", "35 heures", "RTT", "JDR", "forfait jours", "218 jours"],
        visite: [
          {
            cible: "param-gta-cycles",
            titre: "Les cycles de travail",
            texte: "Chaque carte résume un cycle : durée, RTT ou JDR calculés, et horaire collectif. Le crayon ouvre la modification.",
          },
          {
            cible: "param-gta-cycle-formulaire",
            titre: "Ajouter ou modifier un cycle",
            texte: "Choisissez bien le code : il ne pourra plus être modifié. Pour un forfait jours, indiquez seulement les jours travaillés par an.",
          },
        ],
      },
      majorations: {
        id: "parametrage-gta-majorations",
        module: MODULE,
        onglet: "GTA",
        sousOnglet: "Majorations heures sup",
        route: "/parametrage?onglet=gta&sous=majorations",
        rolesAutorises: ADMIN,
        objectif: "Fixer le taux de majoration et le mode de compensation de chaque tranche d'heures supplémentaires.",
        actionsPrincipales: [
          "Ajouter une tranche avec la dernière ligne du tableau.",
          "Modifier l'intitulé, le taux ou la compensation d'une tranche.",
          "Supprimer une tranche, après confirmation.",
        ],
        processEtapes: [
          "Modifiez les champs directement dans la ligne de la tranche.",
          "Cliquez sur l'icône d'enregistrement de cette ligne.",
          "Pour une nouvelle tranche, remplissez la dernière ligne, puis cliquez sur « Ajouter ».",
        ],
        reglesCles: [
          "Chaque ligne s'enregistre séparément.",
          "Le taux est compris entre 0 et 300 %.",
          "Repos compensateur : les heures majorées alimentent le compteur de récupération.",
          "Paiement : les heures majorées sont versées en paie.",
        ],
        motsCles: ["majoration", "heures supplémentaires", "taux", "tranche", "repos compensateur", "récupération", "paiement"],
        visite: [
          {
            cible: "param-gta-majorations",
            titre: "Les heures supplémentaires",
            texte: "Un taux et une compensation par tranche : repos compensateur ou paiement. Chaque ligne s'enregistre séparément ; la dernière sert à en ajouter une.",
          },
        ],
      },
      feries: {
        id: "parametrage-gta-feries",
        module: MODULE,
        onglet: "GTA",
        sousOnglet: "Jours fériés & ponts",
        route: "/parametrage?onglet=gta&sous=feries",
        rolesAutorises: ADMIN,
        objectif: "Tenir le calendrier des jours non travaillés, exclus du calcul des jours ouvrés des demandes d'absence.",
        actionsPrincipales: [
          "Afficher le calendrier d'une année.",
          "Ajouter un pont, une fermeture ou un jour férié supplémentaire.",
          "Supprimer un jour ajouté, après confirmation.",
        ],
        processEtapes: [
          "Choisissez l'année en haut du calendrier.",
          "Choisissez la nature du jour, sa date et son libellé.",
          "Cliquez sur « Ajouter au calendrier ».",
        ],
        reglesCles: [
          "Les jours fériés légaux sont verrouillés : ils ne se suppriment pas.",
          "Un jour qui tombe un week-end ne peut pas être ajouté : il n'est déjà pas travaillé.",
          "Un jour supprimé redevient un jour ouvré.",
          "Un jour férié ajouté recalcule les JDR des forfaits jours ; un pont ou une fermeture ne les réduit pas.",
        ],
        motsCles: ["jours fériés", "pont", "fermeture", "calendrier", "jour férié local", "jours ouvrés"],
        visite: [
          {
            cible: "param-gta-feries",
            titre: "Jours fériés et ponts",
            texte: "Ces jours ne sont pas décomptés des demandes d'absence. Ajoutez vos ponts et fermetures ; les jours fériés légaux, marqués d'un cadenas, sont verrouillés.",
          },
        ],
      },
    },
  },
  organisation: {
    id: "parametrage-adp",
    module: MODULE,
    onglet: "Administration du personnel",
    sousOnglet: null,
    route: "/parametrage?onglet=organisation",
    rolesAutorises: ADMIN,
    objectif: "Gérer les listes de choix proposées dans les formulaires de l'Administration du personnel.",
    actionsPrincipales: [
      "Ajouter un élément avec le formulaire placé à côté de la liste.",
      "Modifier un élément avec le crayon.",
      "Désactiver ou réactiver un élément avec le bouton marche / arrêt.",
    ],
    processEtapes: [
      "Choisissez un des 6 sous-onglets.",
      "Pour un ajout, remplissez le formulaire, puis validez.",
      "Pour une modification, cliquez sur le crayon de la ligne, modifiez, puis enregistrez.",
    ],
    reglesCles: [
      "Aucune suppression : un élément désactivé n'est plus proposé à la saisie, mais reste affiché sur les fiches qui l'utilisent déjà.",
      "Deux éléments d'une même liste ne peuvent pas porter le même libellé, même avec une casse ou des accents différents.",
      "Le nombre de fiches qui utilisent un élément est affiché sur sa ligne.",
    ],
    motsCles: ["référentiel", "liste", "désactiver", "réactiver", "administration du personnel", "ADP"],
    visite: [
      {
        cible: "param-adp-rubriques",
        titre: "Les référentiels du personnel",
        texte: "6 listes alimentent les formulaires : services, postes, sites, types de documents, catégories de tickets, mutuelle et prévoyance.",
      },
    ],
    sousOnglets: {
      services: {
        id: "parametrage-adp-services",
        module: MODULE,
        onglet: "Administration du personnel",
        sousOnglet: "Services",
        route: "/parametrage?onglet=organisation&sous=services",
        rolesAutorises: ADMIN,
        objectif: "Gérer les services et départements proposés sur les contrats.",
        actionsPrincipales: ["Ajouter un service avec son code et son libellé.", "Modifier le code ou le libellé d'un service.", "Désactiver ou réactiver un service."],
        processEtapes: ["Saisissez le code et le libellé du service.", "Validez l'ajout.", "Créez ensuite ses postes dans le sous-onglet « Postes »."],
        reglesCles: [
          "Le code compte 2 à 20 caractères : majuscules, chiffres ou « _ ».",
          "Un changement de code est reporté sur les salariés, les contrats, les postes et le recrutement.",
          "Le code RH ne peut pas être modifié : il porte les droits d'accès du service RH.",
        ],
        motsCles: ["service", "département", "code service", "organisation"],
        visite: [
          {
            cible: "param-adp-liste",
            titre: "La liste des éléments",
            texte: "Le crayon modifie un élément, le bouton marche / arrêt le désactive. Rien ne se supprime : les fiches qui utilisent déjà l'élément le conservent.",
          },
          {
            cible: "param-adp-ajout",
            titre: "Ajouter un élément",
            texte: "Le nouvel élément est aussitôt proposé dans les formulaires. Un libellé déjà utilisé est signalé dès la saisie.",
          },
        ],
      },
      postes: {
        id: "parametrage-adp-postes",
        module: MODULE,
        onglet: "Administration du personnel",
        sousOnglet: "Postes",
        route: "/parametrage?onglet=organisation&sous=postes",
        rolesAutorises: ADMIN,
        objectif: "Gérer les intitulés de poste proposés selon le service choisi.",
        actionsPrincipales: ["Ajouter un poste rattaché à un service.", "Renommer un poste ou changer son service.", "Désactiver ou réactiver un poste."],
        processEtapes: ["Choisissez le service de rattachement.", "Saisissez l'intitulé du poste.", "Validez l'ajout."],
        reglesCles: ["Un poste se rattache à un service actif.", "Un renommage est reporté sur les contrats qui portent ce poste."],
        motsCles: ["poste", "intitulé", "métier", "fonction", "service de rattachement"],
        visite: [],
      },
      sites: {
        id: "parametrage-adp-sites",
        module: MODULE,
        onglet: "Administration du personnel",
        sousOnglet: "Sites",
        route: "/parametrage?onglet=organisation&sous=sites",
        rolesAutorises: ADMIN,
        objectif: "Gérer les lieux de travail proposés sur les contrats et les avenants.",
        actionsPrincipales: ["Ajouter un site, avec sa ville ou son adresse courte.", "Renommer un site.", "Désactiver ou réactiver un site."],
        processEtapes: ["Saisissez le nom du site.", "Complétez la ville ou l'adresse courte.", "Validez l'ajout."],
        reglesCles: ["Un renommage est reporté sur le lieu de travail des contrats."],
        motsCles: ["site", "lieu de travail", "établissement", "ville", "adresse"],
        visite: [],
      },
      documents: {
        id: "parametrage-adp-documents",
        module: MODULE,
        onglet: "Administration du personnel",
        sousOnglet: "Types de documents",
        route: "/parametrage?onglet=organisation&sous=documents",
        rolesAutorises: ADMIN,
        objectif: "Gérer les pièces justificatives demandées aux salariés dans « Mon dossier ».",
        actionsPrincipales: ["Ajouter un type de document.", "Indiquer si le document est obligatoire.", "Désactiver ou réactiver un type de document."],
        processEtapes: ["Saisissez le libellé du document.", "Cochez « Obligatoire » si nécessaire.", "Validez l'ajout."],
        reglesCles: ["Un document obligatoire porte le badge « Obligatoire » dans « Mon dossier »."],
        motsCles: ["document", "pièce justificative", "obligatoire", "mon dossier"],
        visite: [],
      },
      tickets: {
        id: "parametrage-adp-tickets",
        module: MODULE,
        onglet: "Administration du personnel",
        sousOnglet: "Catégories de tickets",
        route: "/parametrage?onglet=organisation&sous=tickets",
        rolesAutorises: ADMIN,
        objectif: "Gérer les thèmes proposés à l'ouverture d'un ticket RH.",
        actionsPrincipales: ["Ajouter une catégorie.", "Renommer une catégorie.", "Désactiver ou réactiver une catégorie."],
        processEtapes: ["Saisissez le libellé de la catégorie.", "Validez l'ajout."],
        reglesCles: ["Une catégorie désactivée n'est plus proposée aux salariés, mais les tickets existants la conservent."],
        motsCles: ["ticket", "catégorie", "thème", "demande RH"],
        visite: [],
      },
      protection: {
        id: "parametrage-adp-protection",
        module: MODULE,
        onglet: "Administration du personnel",
        sousOnglet: "Mutuelle & Prévoyance",
        route: "/parametrage?onglet=organisation&sous=protection",
        rolesAutorises: ADMIN,
        objectif: "Gérer les régimes de mutuelle et de prévoyance, et les motifs de dispense, de modification et de résiliation.",
        actionsPrincipales: [
          "Ajouter un régime de mutuelle, avec ou sans option, avec ou sans famille.",
          "Ajouter un régime de prévoyance.",
          "Ajouter un motif de dispense d'adhésion, de modification ou de résiliation.",
        ],
        processEtapes: ["Repérez la liste concernée : mutuelle, prévoyance ou motifs.", "Remplissez le formulaire placé à côté.", "Validez l'ajout."],
        reglesCles: ["Les indicateurs « avec option » et « avec famille » d'un régime, et le type d'un motif, sont fixés à la création."],
        motsCles: ["mutuelle", "prévoyance", "protection sociale", "dispense", "résiliation", "motif", "option", "famille"],
        visite: [],
      },
    },
  },
  entretiens: {
    id: "parametrage-entretiens",
    module: MODULE,
    onglet: "Entretiens & Performance",
    sousOnglet: null,
    route: "/parametrage?onglet=entretiens",
    rolesAutorises: ADMIN,
    objectif: "Régler les compétences, les échelles de notes, la matrice 9-box et les délais du parcours professionnel.",
    actionsPrincipales: [
      "Gérer les compétences évaluées dans « Compétences ».",
      "Nommer les niveaux de notes dans « Échelles & libellés ».",
      "Fixer les seuils de performance dans « Matrice 9-box ».",
      "Régler les délais dans « Parcours professionnel ».",
    ],
    processEtapes: ["Ouvrez Paramétrage, puis « Entretiens & Performance ».", "Choisissez un des 4 sous-onglets.", "Modifiez le réglage et enregistrez."],
    reglesCles: ["Ces réglages s'appliquent au module Entretiens & Performance."],
    motsCles: ["entretiens", "performance", "compétences", "notes", "9-box", "parcours professionnel"],
    visite: [],
    sousOnglets: {
      competences: {
        id: "parametrage-entretiens-competences",
        module: MODULE,
        onglet: "Entretiens & Performance",
        sousOnglet: "Compétences",
        route: "/parametrage?onglet=entretiens&sous=competences",
        rolesAutorises: ADMIN,
        objectif: "Gérer les compétences évaluées pendant les entretiens.",
        actionsPrincipales: [
          "Ajouter une compétence et la ranger dans une famille.",
          "Modifier le libellé ou la famille d'une compétence.",
          "Désactiver ou réactiver une compétence.",
        ],
        processEtapes: ["Saisissez le libellé de la compétence.", "Choisissez une famille existante ou saisissez-en une nouvelle.", "Cliquez sur « Ajouter »."],
        reglesCles: ["Une compétence ne se supprime pas : désactivée, elle reste dans les entretiens qui la contiennent.", "Deux compétences ne peuvent pas porter le même libellé."],
        motsCles: ["compétence", "famille", "savoir-être", "savoir-faire", "référentiel"],
        visite: [
          {
            cible: "param-entretiens-competences",
            titre: "Les compétences évaluées",
            texte: "Cette liste alimente les entretiens. Une compétence désactivée reste dans les entretiens qui la contiennent déjà.",
          },
        ],
      },
      echelles: {
        id: "parametrage-entretiens-echelles",
        module: MODULE,
        onglet: "Entretiens & Performance",
        sousOnglet: "Échelles & libellés",
        route: "/parametrage?onglet=entretiens&sous=echelles",
        rolesAutorises: ADMIN,
        objectif: "Nommer les niveaux de 1 à 5 des notes de compétence et de l'évaluation globale.",
        actionsPrincipales: ["Modifier le libellé de chaque niveau.", "Activer ou couper la conversion des notes sur 10."],
        processEtapes: ["Modifiez les libellés, du niveau 1 (le plus bas) au niveau 5 (le plus haut).", "Activez la conversion sur 10 si vous en avez besoin.", "Cliquez sur « Enregistrer »."],
        reglesCles: [
          "Deux niveaux d'une même échelle ne peuvent pas porter le même libellé.",
          "Conversion sur 10 : une note de 4 sur 5 vaut 8 sur 10, pour la comparer aux notes de la Formation et du Recrutement.",
        ],
        motsCles: ["échelle", "note", "niveau", "libellé", "évaluation globale", "conversion sur 10"],
        visite: [
          {
            cible: "param-entretiens-echelles",
            titre: "Les échelles de notes",
            texte: "Nommez chaque niveau, de 1 (le plus bas) à 5 (le plus haut), pour les compétences et pour l'évaluation globale.",
          },
        ],
      },
      matrice: {
        id: "parametrage-entretiens-matrice",
        module: MODULE,
        onglet: "Entretiens & Performance",
        sousOnglet: "Matrice 9-box",
        route: "/parametrage?onglet=entretiens&sous=matrice",
        rolesAutorises: ADMIN,
        objectif: "Définir à partir de quelle note la performance est faible, moyenne ou élevée dans la matrice 9-box.",
        actionsPrincipales: ["Choisir la note maximale du niveau « Faible ».", "Choisir la note maximale du niveau « Moyen ».", "Contrôler l'aperçu de la correspondance."],
        processEtapes: ["Choisissez les deux seuils.", "Vérifiez l'aperçu, mis à jour aussitôt.", "Cliquez sur « Enregistrer »."],
        reglesCles: ["Le seuil « Moyen » doit être supérieur au seuil « Faible ».", "Le potentiel est noté de 1 à 3 : chaque note correspond à un niveau, sans seuil à régler."],
        motsCles: ["9-box", "matrice", "performance", "potentiel", "seuil", "talents"],
        visite: [
          {
            cible: "param-entretiens-matrice",
            titre: "La matrice 9-box",
            texte: "Choisissez les notes qui correspondent à une performance faible, moyenne ou élevée. L'aperçu se met à jour pendant la saisie.",
          },
        ],
      },
      parcours: {
        id: "parametrage-entretiens-parcours",
        module: MODULE,
        onglet: "Entretiens & Performance",
        sousOnglet: "Parcours professionnel",
        route: "/parametrage?onglet=entretiens&sous=parcours",
        rolesAutorises: ADMIN,
        objectif: "Régler les délais de l'entretien de parcours professionnel, qui servent à signaler les entretiens dus.",
        actionsPrincipales: ["Régler le délai du premier entretien après l'embauche.", "Régler la fréquence de l'entretien périodique.", "Régler la fréquence de l'état des lieux récapitulatif."],
        processEtapes: ["Saisissez les 3 délais.", "Comparez-les au délai légal rappelé sous chaque champ.", "Cliquez sur « Enregistrer »."],
        reglesCles: [
          "Délais légaux affichés : 12 mois après l'embauche, puis tous les 4 ans, avec un état des lieux tous les 8 ans (Code du travail, art. L6315-1).",
          "L'état des lieux ne peut pas être plus fréquent que l'entretien périodique.",
        ],
        motsCles: ["parcours professionnel", "entretien professionnel", "délai légal", "état des lieux", "L6315-1"],
        visite: [
          {
            cible: "param-entretiens-parcours",
            titre: "Les délais du parcours professionnel",
            texte: "Ces délais servent à signaler les entretiens dus dans les campagnes. Le délai légal est rappelé sous chaque champ.",
          },
        ],
      },
    },
  },
  document: {
    id: "parametrage-document",
    module: MODULE,
    onglet: "Document",
    sousOnglet: null,
    route: "/parametrage?onglet=document",
    rolesAutorises: ADMIN,
    objectif: "Gérer les modèles Word qui servent à générer les contrats de travail, les avenants et les certificats de travail en PDF.",
    actionsPrincipales: [
      "Télécharger un des 4 modèles : contrat de travail CDI, contrat de travail CDD, avenant de changement de temps de travail, certificat de travail.",
      "Voir le rendu d'un modèle avec « Aperçu PDF », rempli de valeurs d'exemple.",
      "Remplacer un modèle par votre fichier Word avec « Remplacer (.docx) ».",
      "Consulter la liste des variables utilisables dans les modèles.",
    ],
    processEtapes: [
      "Ouvrez Paramétrage, puis « Document ».",
      "Cliquez sur « Télécharger (.docx) » sur le modèle à modifier.",
      "Modifiez le fichier dans Word, en gardant les variables entre doubles accolades.",
      "Cliquez sur « Remplacer (.docx) » et choisissez votre fichier.",
      "Vérifiez le résultat avec « Aperçu PDF ».",
    ],
    reglesCles: [
      "Le dernier modèle importé sert à toutes les générations suivantes. Les PDF déjà générés ne changent pas.",
      "Les modèles d'origine sont une base de travail : faites-les relire avant de les utiliser.",
      "Fichier accepté : Word .docx de 3 Mo au plus. Une variable inconnue, une zone de texte, des colonnes, une note de bas de page ou une modification suivie est refusée, avec l'explication.",
      "Une information absente du dossier est laissée en pointillés dans le PDF et signalée à la génération.",
      "Le signataire de l'entreprise est la personne connectée qui génère le document. Pour un certificat déposé automatiquement avant le terme d'un contrat, c'est le RH référent du salarié, sinon un RH / Admin du service RH.",
      "Certificat de travail : la ligne du tableau des emplois se répète pour chaque période. Le texte placé entre {{si_portabilite}} et {{fin_portabilite}} disparaît du PDF en cas de démission, de retraite ou de décès, ou sans mutuelle ni prévoyance ; un modèle sans ces deux balises autour de la portabilité est refusé.",
      "L'apprentissage et la professionnalisation passent par un Cerfa : ils n'ont pas de modèle ici.",
    ],
    motsCles: ["modèle Word", "modèle de contrat", "docx", "variables", "balises", "contrat de travail", "avenant", "certificat de travail", "CDI", "CDD", "aperçu PDF", "importer un modèle", "remplacer un modèle"],
    visite: [
      {
        cible: "param-document-modeles",
        titre: "Les modèles Word",
        texte: "Un modèle par document : téléchargez-le, modifiez-le dans Word, puis remplacez-le. « Aperçu PDF » montre le résultat avec des valeurs d'exemple.",
      },
      {
        cible: "param-document-variables",
        titre: "Les variables disponibles",
        texte: "Recopiez-les dans vos modèles avec leurs accolades : elles sont remplacées par les données de l'entreprise, du salarié et du contrat.",
      },
    ],
    sousOnglets: {},
  },
  acces: {
    id: "parametrage-acces",
    module: MODULE,
    onglet: "Annuaire des accès",
    sousOnglet: null,
    route: "/parametrage?onglet=acces",
    rolesAutorises: ADMIN,
    objectif: "Voir qui a accès au SIRH, avec quel rôle et dans quel état se trouve son compte.",
    actionsPrincipales: [
      "Rechercher un salarié par nom, e-mail ou matricule.",
      "Filtrer par rôle, service, état du compte, double authentification ou écart de rôle.",
      "Ouvrir les événements d'un compte dans le journal d'audit avec « Journal ».",
      "Ouvrir l'application avec les droits d'un compte avec « Tester ».",
    ],
    processEtapes: [
      "Ouvrez Paramétrage, puis « Annuaire des accès ».",
      "Choisissez un ou plusieurs filtres, puis cliquez sur « Filtrer ».",
      "Sur la ligne du salarié, cliquez sur « Journal » pour voir ses événements, ou sur « Tester » pour utiliser l'application avec ses droits.",
      "Pour terminer un test, quittez le mode proxy depuis le bandeau affiché en haut de la page.",
    ],
    reglesCles: [
      "Annuaire des accès en lecture seule : ni le rôle, ni le mot de passe, ni le blocage d'un compte ne s'y modifient.",
      "Un compte bloqué se débloque seul à l'heure indiquée ; un salarié sorti n'a plus accès, même si son compte existe encore.",
      "Un salarié « Sans compte » embauché depuis « Parcours » active son compte avec un lien, créé dans « Parcours » par le service RH ou un RH / Admin.",
      "« Encadre sans le rôle Manager » : des salariés présents lui sont rattachés, mais son rôle est Collaborateur. « Manager sans équipe » : personne ne lui est rattaché.",
      "Pendant un test, les actions sont réelles, faites au nom du compte testé, et tracées au nom de l'administrateur dans le journal d'audit.",
      "« Tester » n'est proposé ni pour son propre compte, ni pour un salarié sorti ou sans compte, ni pendant un test déjà en cours.",
      "En mode proxy, l'annuaire des accès n'est accessible que si le compte testé est lui aussi RH / Admin.",
      "Les mots de passe, les secrets de double authentification, les salaires, le NIR et l'IBAN n'y figurent jamais.",
    ],
    motsCles: ["annuaire des accès", "accès", "compte", "rôle", "droits", "habilitation", "compte bloqué", "sans compte", "double authentification", "tester un compte", "mode proxy", "écart de rôle"],
    visite: [
      {
        cible: "param-acces-filtres",
        titre: "Trouver un compte",
        texte: "Recherchez un salarié, ou filtrez par rôle, service, état du compte, double authentification ou écart de rôle.",
      },
      {
        cible: "param-acces-liste",
        titre: "Les accès de chaque salarié",
        texte: "Rôle, état du compte et double authentification. « Journal » ouvre les événements du compte ; « Tester » ouvre l'application avec ses droits, et tout est tracé à votre nom.",
      },
    ],
    sousOnglets: {},
  },
  cybersecurite: {
    id: "parametrage-cybersecurite",
    module: MODULE,
    onglet: "Cybersécurité",
    sousOnglet: null,
    route: "/parametrage?onglet=cybersecurite",
    rolesAutorises: ADMIN,
    objectif: "Contrôler les protections actives, réagir à une cyberattaque, consulter le journal d'audit et protéger son propre compte.",
    actionsPrincipales: [
      "Vérifier l'état des protections dans « Synthèse ».",
      "Suivre la fiche réflexe en cas de cyberattaque dans « Gestion de crise ».",
      "Rechercher et exporter des événements dans « Journal d'audit ».",
      "Suivre les garde-fous RGPD, exporter ou effacer les données d'une personne dans « RGPD ».",
      "Protéger son compte dans « Double authentification ».",
    ],
    processEtapes: ["Ouvrez Paramétrage, puis « Cybersécurité ».", "Choisissez un des 5 sous-onglets."],
    reglesCles: ["En mode proxy, cet onglet n'est accessible que si le compte testé est lui aussi RH / Admin."],
    motsCles: ["cybersécurité", "sécurité", "crise", "audit", "2FA", "mode proxy"],
    visite: [],
    sousOnglets: {
      synthese: {
        id: "parametrage-cybersecurite-synthese",
        module: MODULE,
        onglet: "Cybersécurité",
        sousOnglet: "Synthèse",
        route: "/parametrage?onglet=cybersecurite&sous=synthese",
        rolesAutorises: ADMIN,
        objectif: "Voir l'état réel des protections du SIRH.",
        actionsPrincipales: [
          "Contrôler la politique de mot de passe, le verrouillage des comptes et l'expiration des sessions.",
          "Contrôler le chiffrement du NIR et de l'IBAN, et le blocage de la connexion de démonstration.",
          "Suivre le nombre de comptes RH / Admin protégés par la double authentification.",
          "Contrôler les en-têtes HTTP de sécurité reçus par le navigateur.",
        ],
        processEtapes: ["Parcourez les cartes.", "Repérez celles qui portent le badge « À vérifier ».", "Lisez le détail de la carte, puis prévenez la personne qui administre le serveur."],
        reglesCles: [
          "« Actif » : la protection est en place. « À vérifier » : une action est nécessaire. « Facultatif » : simple information.",
          "Les valeurs sont mesurées sur le serveur, en base ou dans le navigateur ; rien ne se règle sur cet écran.",
          "La clé de chiffrement n'est jamais affichée.",
        ],
        motsCles: ["synthèse", "contrôle", "mot de passe", "verrouillage", "expiration", "chiffrement", "NIR", "IBAN", "en-têtes HTTP"],
        visite: [
          {
            cible: "param-cyber-synthese",
            titre: "L'état des protections",
            texte: "Chaque carte montre l'état réel d'un contrôle. « Actif » : tout va bien. « À vérifier » : une action est nécessaire.",
          },
        ],
      },
      crise: {
        id: "parametrage-cybersecurite-crise",
        module: MODULE,
        onglet: "Cybersécurité",
        sousOnglet: "Gestion de crise",
        route: "/parametrage?onglet=cybersecurite&sous=crise",
        rolesAutorises: ADMIN,
        objectif: "Savoir quoi faire, qui prévenir et dans quels délais en cas de cyberattaque ou de fuite de données.",
        actionsPrincipales: [
          ...CRISE_CYBER.contacts.map((c) => `Contact, ${c.nom} : ${c.role} (${c.liens.map((l) => (l.url.startsWith("https:") ? l.url : l.libelle)).join(", ")})`),
          "Imprimer la fiche à l'avance, pour l'avoir sous la main si le SIRH est indisponible.",
        ],
        processEtapes: CRISE_CYBER.etapes.map((e) => `${e.titre}. ${e.actions.join(" ")}`),
        reglesCles: [
          CRISE_CYBER.intro,
          ...CRISE_CYBER.delais.map((d) => `${d.cadre} sous ${d.delai}. ${d.obligation}`),
          CRISE_CYBER.noteDelais,
          `Sauvegarde 3-2-1 : ${CRISE_CYBER.sauvegarde.map((s) => `${s.nombre} ${s.texte}`).join(", ")}. ${CRISE_CYBER.conseilSauvegarde}`,
          ...ROTATION_SECRETS,
          `Contacts et délais vérifiés le ${CRISE_CYBER.verifieLe}.`,
        ],
        motsCles: [
          "crise", "cyberattaque", "incident", "rançongiciel", "piratage", "fuite de données", "ANSSI", "CERT-FR", "3218", "CNIL", "Cybermalveillance",
          "17Cyber", "NIS2", "RGPD", "24 h", "72 h", "sauvegarde", "3-2-1", "confinement", "retour d'expérience",
          "rotation des secrets", "SESSION_SECRET", "ENCRYPTION_KEY",
        ],
        visite: [
          {
            cible: "param-cyber-crise-urgence",
            titre: "En cas de cyberattaque",
            texte: "Qui contacter et dans quels délais : 24 h et 72 h à partir de la découverte de l'incident. Imprimez cette fiche, car le SIRH peut être indisponible pendant une crise.",
          },
          {
            cible: "param-cyber-crise-etapes",
            titre: "Les 4 étapes de la crise",
            texte: "Préparer et détecter, confiner, éradiquer et reprendre, puis tirer les leçons. Plus bas : la règle de sauvegarde 3-2-1 et la rotation des secrets.",
          },
        ],
      },
      journal: {
        id: "parametrage-cybersecurite-journal",
        module: MODULE,
        onglet: "Cybersécurité",
        sousOnglet: "Journal d'audit",
        route: "/parametrage?onglet=cybersecurite&sous=journal",
        rolesAutorises: ADMIN,
        objectif: "Retrouver les événements de sécurité : connexions, comptes bloqués, salariés créés, embauches annulées, sorties enregistrées ou annulées, liens d'activation, comptes activés, mode proxy, données sensibles révélées, exports, effacements et purges RGPD.",
        actionsPrincipales: ["Filtrer par événement, par utilisateur ou par période.", "Exporter le résultat en CSV."],
        processEtapes: ["Choisissez un ou plusieurs filtres.", "Cliquez sur « Filtrer ».", "Cliquez sur « Exporter en CSV » pour conserver le résultat."],
        reglesCles: [
          "Le journal ne peut être ni modifié ni effacé.",
          "Chaque export est lui-même inscrit au journal.",
          "Une action faite en mode proxy indique le vrai compte et le compte testé.",
        ],
        motsCles: ["journal d'audit", "événement", "connexion", "échec", "salarié créé", "embauche annulée", "sortie enregistrée", "sortie annulée", "lien d'activation", "compte activé", "compte bloqué", "mode proxy", "export", "CSV", "adresse IP"],
        visite: [
          {
            cible: "param-cyber-journal-filtres",
            titre: "Rechercher un événement",
            texte: "Filtrez par événement, utilisateur ou période. « Exporter en CSV » reprend les filtres appliqués, et l'export est lui-même inscrit au journal.",
          },
          {
            cible: "param-cyber-journal",
            titre: "Le journal d'audit",
            texte: "Connexions, comptes bloqués, mode proxy, données sensibles révélées : du plus récent au plus ancien. Personne ne peut modifier ni effacer ce journal.",
          },
        ],
      },
      rgpd: {
        id: "parametrage-cybersecurite-rgpd",
        module: MODULE,
        onglet: "Cybersécurité",
        sousOnglet: "RGPD",
        route: "/parametrage?onglet=cybersecurite&sous=rgpd",
        rolesAutorises: ADMIN,
        objectif: "Suivre les garde-fous RGPD et répondre aux demandes d'accès, de portabilité et d'effacement.",
        actionsPrincipales: [
          "Vérifier les durées de conservation, l'information des candidats et l'accès direct à la base.",
          "Exporter les données d'un candidat ou d'un salarié, en PDF ou en JSON.",
          "Effacer définitivement un candidat, ou un salarié sorti depuis plus de 3 ans.",
        ],
        processEtapes: [
          "Vérifiez l'identité du demandeur, puis les exceptions de l'article 17 §3.",
          "Choisissez « Candidat » (adresse e-mail) ou « Salarié » (matricule), puis cliquez sur « Rechercher les données ».",
          "Contrôlez l'aperçu, choisissez le motif, saisissez EFFACER et votre mot de passe, puis cliquez sur « Effacer définitivement ».",
          "Exportez le journal d'audit et gardez-le hors de la base.",
        ],
        reglesCles: [
          "L'effacement est définitif : base et fichiers joints, en une seule opération. Une personne recrutée, un salarié présent ou sorti depuis moins de 3 ans ne peuvent pas être effacés.",
          "Exports, effacements, refus et purges sont inscrits au journal d'audit, sans nom, e-mail ni CV.",
          "Export et effacement sont réservés au vrai compte RH / Admin et bloqués en mode proxy. Chacun peut exporter ses propres données depuis son menu de profil.",
          "Le NIR et l'IBAN sont masqués dans les exports. Les appréciations internes sont à relire avant remise.",
          ...RGPD.exceptions.map((e) => `Article 17 §3 : ${e}`),
          ...RGPD.sauvegardes,
        ],
        motsCles: [
          "RGPD", "effacement", "droit à l'oubli", "article 17", "article 15", "article 20", "droit d'accès", "portabilité", "export", "conservation",
          "purge", "anonymisation", "exception", "sauvegarde", "RLS", "candidat", "DPO", "CNIL",
        ],
        visite: [
          {
            cible: "param-cyber-rgpd-etat",
            titre: "Les garde-fous RGPD",
            texte: "État lu en base : durées de conservation, candidats à informer, décision humaine obligatoire et accès direct à la base. « À vérifier » signale une action à faire.",
          },
          {
            cible: "param-cyber-rgpd-regles",
            titre: "Avant d'effacer",
            texte: "Les cas où l'effacement se refuse, et ce qui reste dans les sauvegardes jusqu'à leur remplacement.",
          },
          {
            cible: "param-cyber-rgpd-export",
            titre: "Droit d'accès et portabilité",
            texte: "Préparez la copie des données d'un candidat ou d'un salarié, en PDF ou en JSON. Relisez les appréciations internes avant de la remettre.",
          },
          {
            cible: "param-cyber-rgpd-effacement",
            titre: "Droit à l'effacement",
            texte: "La recherche montre ce qui sera supprimé, sans rien effacer. La suppression définitive demande un motif et votre mot de passe, et reste tracée au journal.",
          },
        ],
      },
      "double-auth": {
        id: "parametrage-cybersecurite-double-auth",
        module: MODULE,
        onglet: "Cybersécurité",
        sousOnglet: "Double authentification",
        route: "/parametrage?onglet=cybersecurite&sous=double-auth",
        rolesAutorises: ADMIN,
        objectif: "Protéger son propre compte RH / Admin avec un code à usage unique, en plus du mot de passe.",
        actionsPrincipales: ["Activer la double authentification de son compte.", "La désactiver."],
        processEtapes: [
          "Saisissez votre mot de passe, puis cliquez sur « Commencer l'activation ».",
          "Copiez la clé de configuration dans votre application d'authentification.",
          "Saisissez le code à 6 chiffres affiché par l'application, puis cliquez sur « Activer ».",
        ],
        reglesCles: [
          "La double authentification est facultative, et chacun ne gère que son propre compte.",
          "La clé de configuration n'est plus montrée après l'activation.",
          "Il n'y a pas de code de secours : en cas de téléphone perdu, seule une personne ayant accès à la base peut la retirer.",
          "En mode proxy, elle n'est pas modifiable.",
        ],
        motsCles: ["double authentification", "2FA", "OTP", "code à usage unique", "application d'authentification", "téléphone perdu"],
        visite: [
          {
            cible: "param-cyber-double-auth",
            titre: "Protéger votre compte",
            texte: "Ajoutez un code à usage unique à votre mot de passe. Attention : il n'y a pas de code de secours si vous perdez votre téléphone.",
          },
        ],
      },
    },
  },
  historique: {
    id: "parametrage-historique",
    module: MODULE,
    onglet: "Historique",
    sousOnglet: null,
    route: "/parametrage?onglet=historique",
    rolesAutorises: ADMIN,
    objectif: "Retrouver qui a modifié un réglage du Paramétrage, quand, et ce qui a changé.",
    actionsPrincipales: ["Filtrer par section.", "Rechercher un libellé, un auteur ou une action."],
    processEtapes: ["Choisissez une section, ou laissez « Toutes les sections ».", "Saisissez un mot : la liste se met à jour.", "Parcourez les pages, de la plus récente à la plus ancienne."],
    reglesCles: [
      "Les ajouts, modifications, désactivations, réactivations et suppressions de réglages y sont inscrits automatiquement.",
      "Les événements de sécurité (connexions, mode proxy…) se trouvent dans « Cybersécurité > Journal d'audit ».",
    ],
    motsCles: ["historique", "journal", "modification", "auteur", "date", "qui a modifié"],
    visite: [
      {
        cible: "param-historique-filtres",
        titre: "Retrouver une modification",
        texte: "Filtrez par section ou recherchez un libellé, un auteur ou une action.",
      },
      {
        cible: "param-historique-liste",
        titre: "L'historique des réglages",
        texte: "Chaque ligne indique la date, l'auteur et ce qui a changé. Les événements de sécurité sont à part, dans « Cybersécurité > Journal d'audit ».",
      },
    ],
    sousOnglets: {},
  },
};

/** Étape placée dans sa page, telle que jouée par `VisiteGuidee`. `onglet` ou `sous` null : bloc toujours présent. */
export type EtapeParcours = EtapeVisite & { onglet: OngletVisite | null; sous: string | null };

/**
 * Visite du profil connecté, lancée depuis l'onglet `actif`. Depuis « Entreprise », elle parcourt tout le module ; depuis
 * un autre onglet, cet onglet seul. `accessibles` : onglets que le serveur ouvre réellement à cette session. Le rôle est
 * contrôlé fiche par fiche : une visite vide signifie que le profil n'a accès à rien.
 */
export function construireVisite(role: RoleFiche, accessibles: readonly OngletVisite[], actif: OngletVisite): EtapeParcours[] {
  const ouverte = (f: FicheUtilisation) => f.rolesAutorises.includes(role);
  if (!ouverte(FICHE_MODULE)) return [];
  const complete = actif === "entreprise";
  const onglets = (Object.keys(FICHES_ONGLETS) as OngletVisite[]).filter(
    (o) => accessibles.includes(o) && ouverte(FICHES_ONGLETS[o]) && (complete || o === actif),
  );
  return [
    ...(complete ? FICHE_MODULE.visite.map((e) => ({ ...e, onglet: null, sous: null })) : []),
    ...onglets.flatMap((onglet) => [
      ...FICHES_ONGLETS[onglet].visite.map((e) => ({ ...e, onglet, sous: null })),
      ...Object.entries(FICHES_ONGLETS[onglet].sousOnglets)
        .filter(([, f]) => ouverte(f))
        .flatMap(([sous, f]) => f.visite.map((e) => ({ ...e, onglet, sous }))),
    ]),
  ];
}

/** Toutes les fiches du module, à plat : présentation générale, puis chaque onglet suivi de ses sous-onglets. */
export const FICHES_PARAMETRAGE: FicheUtilisation[] = [
  FICHE_MODULE,
  ...Object.values(FICHES_ONGLETS).flatMap(({ sousOnglets, ...onglet }) => [onglet, ...Object.values(sousOnglets)]),
];
