/**
 * Fiches d'utilisation de l'Administration du personnel (ADP) : source unique des textes de la visite guidée (`visite`) et de
 * la base de connaissances du futur assistant (questions de process). Couvre les 4 onglets du module, et les 2 écrans servis
 * par l'ADP hors de ses onglets : « Annuaire » et « Mon dossier ».
 * Texte seul, sans import ni donnée personnelle, pour être lu tel quel par un autre outil.
 * Miroir lisible : docs/FICHES_UTILISATION_ADP.md, à tenir à jour avec ce fichier.
 */

export type RoleFiche = "COLLABORATEUR" | "MANAGER" | "RH_ADMIN";
export const LIBELLES_ROLE: Record<RoleFiche, string> = {
  COLLABORATEUR: "Collaborateur",
  MANAGER: "Manager",
  RH_ADMIN: "RH / Admin",
};

/** Écran où se trouve le bouton « Visite guidée » ; chacun a sa propre visite. */
export type EspaceVisite = "adp" | "annuaire" | "mon-dossier";
/** Pages parcourues par les visites. Les 4 premières sont les onglets de l'ADP (dernier segment de leur adresse). */
export type PageVisite =
  | "dossiers-personnels"
  | "contrats"
  | "evenements"
  | "protection-sociale"
  | "annuaire"
  | "informations"
  | "synthese"
  | "demandes"
  | "depots"
  | "espace";

export type EtapeVisite = {
  /** Valeur de l'attribut `data-tour` du bloc mis en surbrillance. */
  cible: string;
  titre: string;
  texte: string;
  /** Étape retirée quand la visite est lancée depuis cette page. */
  horsPage?: PageVisite;
};

export type FicheUtilisation = {
  /** Identifiant stable. */
  id: string;
  module: "Administration du personnel";
  /** Libellé exact dans l'interface, ou null pour la présentation générale du module. */
  onglet: string | null;
  /** Où trouver l'écran, en clair. */
  chemin: string;
  espace: EspaceVisite;
  /** Page de la visite ; null : blocs présents sur toutes les pages de l'espace. */
  page: PageVisite | null;
  rolesAutorises: RoleFiche[];
  /** Services qui y accèdent aussi, quel que soit le rôle. */
  services?: string[];
  objectif: string;
  prerequis: string[];
  /** Procédures pas à pas : « comment faire X ». */
  etapesProcess: { titre: string; etapes: string[] }[];
  reglesEtBlocages: string[];
  /** Boutons et exports de l'écran, avec leur effet réel. */
  actionsDisponibles: { libelle: string; effet: string }[];
  questionsFrequentes: { question: string; reponse: string }[];
  sourceDonnees: string[];
  droitsAcces: { profil: string; acces: string }[];
  motsCles: string[];
  /** Étapes de la visite guidée, dans l'ordre ; vide si l'écran n'en a pas. */
  visite: EtapeVisite[];
};

const MODULE = "Administration du personnel";
const TOUS: RoleFiche[] = ["COLLABORATEUR", "MANAGER", "RH_ADMIN"];
const ENCADRANTS: RoleFiche[] = ["MANAGER", "RH_ADMIN"];
const ADMIN: RoleFiche[] = ["RH_ADMIN"];
const SERVICE_RH = ["RH"];

const ACCES_RH = [
  { profil: "RH / Admin et salariés du service RH", acces: "Consultation et modification, pour tous les salariés." },
  { profil: "Manager et Collaborateur hors service RH", acces: "Aucun accès : l'onglet n'apparaît pas et son adresse affiche une page introuvable." },
];
const ACCES_PERSONNEL = [{ profil: "Tous les profils", acces: "Ses propres informations uniquement." }];

/* ---------------------------------------------------------------- Administration du personnel : 4 onglets */

/** Présentation générale. Ses étapes de visite portent sur des blocs présents dans les 4 onglets. */
export const FICHE_MODULE: FicheUtilisation = {
  id: "adp",
  module: MODULE,
  onglet: null,
  chemin: "Menu latéral > Administration du personnel",
  espace: "adp",
  page: null,
  rolesAutorises: ADMIN,
  services: SERVICE_RH,
  objectif: "Rechercher un salarié une seule fois, puis gérer son dossier, ses contrats, ses absences et sa protection sociale.",
  prerequis: [
    "Avoir le profil RH / Admin, ou appartenir au service RH.",
    "Connaître le matricule, le nom ou le prénom du salarié.",
    "Pour les listes de choix (services, postes, sites, types de documents, mutuelle, prévoyance) : les avoir réglées dans « Paramétrage » (RH / Admin).",
  ],
  etapesProcess: [
    {
      titre: "Rechercher et ouvrir un salarié",
      etapes: [
        "En haut du module, saisissez le matricule, le nom ou le prénom. Le N° période est facultatif.",
        "Cliquez sur « Rechercher ».",
        "Si plusieurs salariés correspondent, cliquez sur la bonne ligne.",
        "Si la liste des périodes s'affiche, choisissez une période ou « Toutes les périodes ».",
        "Changez d'onglet : le salarié et la période restent sélectionnés.",
      ],
    },
  ],
  reglesEtBlocages: [
    "La recherche exige au moins le matricule, le nom ou le prénom ; le N° période seul ne suffit pas.",
    "Le nom et le prénom se cherchent par leur début, sans tenir compte des accents ni des majuscules. Le matricule doit être complet.",
    "Date d'embauche affichée : début du premier contrat de la suite continue actuelle. Un seul jour d'écart entre deux contrats la fait repartir au contrat suivant.",
    "La date de fin n'apparaît que si le salarié en a une.",
    "Salarié sorti : sa dernière période est sélectionnée automatiquement si aucun numéro n'est demandé.",
    "Dossier personnel, Contrat et Protection sociale : quitter la page avec une saisie non enregistrée affiche une demande de confirmation. L'onglet Événement n'en affiche pas.",
  ],
  actionsDisponibles: [
    { libelle: "Rechercher", effet: "Cherche parmi tous les salariés et ouvre celui qui correspond dans l'onglet affiché. Ne modifie rien." },
    { libelle: "Dossier personnel, Contrat, Événement, Protection sociale", effet: "Changent d'onglet en gardant le salarié et la période sélectionnés." },
    { libelle: "Visite guidée", effet: "Présente les écrans étape par étape, en lecture seule. Avec une saisie en cours, la visite reste sur l'onglet affiché." },
  ],
  questionsFrequentes: [
    { question: "Pourquoi la date d'embauche affichée n'est-elle pas celle du tout premier contrat ?", reponse: "Elle suit l'emploi continu : après une interruption, même d'un jour, elle repart au début du contrat suivant." },
    { question: "Où créer un nouveau salarié ?", reponse: "Pas dans ces 4 onglets : ils gèrent des salariés déjà présents dans la base. L'import en masse de « Vue globale » met à jour des salariés existants, sans en créer." },
    { question: "Où traiter les tickets et les documents de tous les salariés ?", reponse: "Dans « Communication », onglets « Suivi ticket » et « Suivi document »." },
    { question: "Où importer ou exporter des salariés en masse ?", reponse: "Dans « Vue globale », avec un fichier Excel." },
  ],
  sourceDonnees: ["Table centrale des salariés (collaborateurs)", "Périodes de contrat (adp_periodes_contrat)"],
  droitsAcces: ACCES_RH,
  motsCles: ["ADP", "administration du personnel", "recherche salarié", "matricule", "période", "date d'embauche", "salarié sorti", "visite guidée"],
  visite: [
    {
      cible: "adp-recherche",
      titre: "Rechercher un salarié",
      texte: "Un matricule, un nom ou un prénom suffit ; le N° période est facultatif. Une seule recherche sert aux 4 onglets.",
    },
    {
      cible: "adp-salarie",
      titre: "Le salarié sélectionné",
      texte: "Son nom, son matricule et sa date d'embauche sans coupure restent visibles d'un onglet à l'autre. Une date de fin s'ajoute s'il en a une.",
    },
    {
      cible: "adp-onglets",
      titre: "Les 4 onglets",
      texte: "Dossier personnel, Contrat, Événement et Protection sociale : changez d'onglet sans refaire la recherche, le salarié et la période sont conservés.",
    },
    {
      cible: "adp-onglets",
      titre: "Dossier personnel",
      texte: "Il réunit l'état civil, les coordonnées, le RIB, la famille et les documents. Pour le visiter en détail, ouvrez cet onglet puis relancez la visite.",
      horsPage: "dossiers-personnels",
    },
  ],
};

export const FICHE_DOSSIER: FicheUtilisation = {
  id: "adp-dossier-personnel",
  module: MODULE,
  onglet: "Dossier personnel",
  chemin: "Administration du personnel > Dossier personnel",
  espace: "adp",
  page: "dossiers-personnels",
  rolesAutorises: ADMIN,
  services: SERVICE_RH,
  objectif: "Tenir à jour l'état civil, les coordonnées, le contact d'urgence, le mode de paiement et la famille d'un salarié.",
  prerequis: ["Avoir sélectionné un salarié avec la recherche."],
  etapesProcess: [
    {
      titre: "Mettre à jour un dossier",
      etapes: [
        "Recherchez le salarié : son dossier s'ouvre directement.",
        "Modifiez les champs voulus.",
        "Cliquez sur « Enregistrer », puis sur « Oui, enregistrer ».",
      ],
    },
    {
      titre: "Changer l'IBAN ou le numéro de sécurité sociale",
      etapes: [
        "Pour l'IBAN, vérifiez que la méthode de rémunération est « RIB ».",
        "Cliquez sur « Remplacer » à côté du champ, puis saisissez la nouvelle valeur.",
        "Cliquez sur « Enregistrer », puis confirmez.",
      ],
    },
    {
      titre: "Ajouter un enfant ou une personne à charge",
      etapes: [
        "Activez « Possède des enfants / personnes à charge », ou cliquez sur « Ajouter » si la liste existe déjà.",
        "Saisissez le nom, le prénom et la date de naissance, puis cliquez sur « Valider ».",
        "Cliquez sur « Enregistrer » : l'ajout n'est pris en compte qu'à ce moment-là.",
      ],
    },
  ],
  reglesEtBlocages: [
    "Champs obligatoires : nom, prénom et date de naissance.",
    "Le numéro de sécurité sociale compte exactement 15 chiffres.",
    "L'IBAN est contrôlé (format et clé) ; le BIC compte 8 ou 11 caractères.",
    "Choisir une autre méthode que « RIB » efface l'IBAN, le BIC et la banque à l'enregistrement.",
    "Le conjoint n'est conservé que pour une situation « Marié(e) » ou « Pacsé(e) ».",
    "Le numéro de sécurité sociale et l'IBAN sont chiffrés et masqués. Vider le champ puis enregistrer supprime la valeur.",
    "L'adresse mail professionnelle n'est pas modifiable ici.",
    "Le dossier est unique par salarié : la période choisie ne le filtre pas.",
    "Un dossier est conservé 3 ans après la sortie, puis supprimé automatiquement. Son matricule n'est jamais réutilisé.",
  ],
  actionsDisponibles: [
    { libelle: "Révéler", effet: "Affiche le numéro ou l'IBAN pendant 15 secondes et inscrit la consultation au journal d'audit." },
    { libelle: "Remplacer", effet: "Ouvre la saisie d'une nouvelle valeur ; l'ancienne reste en place tant que le dossier n'est pas enregistré." },
    { libelle: "Ajouter", effet: "Ouvre la saisie d'une personne à charge, à confirmer avec « Valider » puis « Enregistrer »." },
    { libelle: "Enfants / personnes à charge", effet: "Affiche ou masque le tableau des personnes, pour les modifier ou les retirer." },
    { libelle: "Enregistrer", effet: "Après confirmation, enregistre le dossier et met à jour le nom, le prénom et la date de naissance dans tout le SIRH." },
    { libelle: "Annuler", effet: "Revient aux dernières valeurs enregistrées." },
  ],
  questionsFrequentes: [
    { question: "Pourquoi le bouton « Enregistrer » est-il grisé ?", reponse: "Aucun champ n'a changé. Il s'active dès la première modification." },
    { question: "Pourquoi ne puis-je pas voir l'IBAN en clair en ouvrant le dossier ?", reponse: "Il est masqué par sécurité. « Révéler » l'affiche 15 secondes et laisse une trace au journal d'audit." },
    { question: "L'IBAN n'apparaît pas dans le formulaire, pourquoi ?", reponse: "Les champs bancaires ne s'affichent que si la méthode de rémunération est « RIB »." },
    { question: "J'ai ajouté un enfant mais il a disparu, pourquoi ?", reponse: "« Valider » ne fait que l'ajouter à la liste. Il faut ensuite cliquer sur « Enregistrer » en bas du dossier." },
    { question: "Peut-on encore ouvrir le dossier d'un salarié sorti ?", reponse: "Oui, pendant 3 ans après sa sortie. Le dossier indique la date de sortie et la fin de conservation." },
  ],
  sourceDonnees: ["Identité : table centrale des salariés (collaborateurs)", "Autres champs : adp_dossiers_personnels, avec le numéro de sécurité sociale et l'IBAN chiffrés", "Famille : adp_personnes_a_charge"],
  droitsAcces: [...ACCES_RH, { profil: "Numéro de sécurité sociale et IBAN", acces: "Masqués pour tous à l'ouverture ; chaque affichage en clair est tracé." }],
  motsCles: ["dossier personnel", "état civil", "adresse", "contact d'urgence", "numéro de sécurité sociale", "IBAN", "RIB", "BIC", "enfants", "personnes à charge", "conjoint", "conservation 3 ans"],
  visite: [
    {
      cible: "adp-dossier-accueil",
      titre: "Dossier personnel",
      texte: "Recherchez un salarié pour ouvrir son dossier. Il reste consultable 3 ans après la sortie, puis il est supprimé automatiquement. Relancez la visite dossier ouvert pour voir chaque bloc.",
    },
    {
      cible: "adp-dossier-identite",
      titre: "Identité et état civil",
      texte: "Le nom, le prénom et la date de naissance sont obligatoires et servent à tout le SIRH. Le numéro de sécurité sociale reste masqué : « Révéler » l'affiche 15 secondes et laisse une trace d'audit.",
    },
    {
      cible: "adp-dossier-remuneration",
      titre: "Méthode de rémunération",
      texte: "Avec « RIB », l'IBAN, le BIC et la banque s'affichent. L'IBAN est masqué et contrôlé. Choisir une autre méthode efface ces coordonnées à l'enregistrement.",
    },
    {
      cible: "adp-dossier-famille",
      titre: "Enfants et personnes à charge",
      texte: "Les personnes ajoutées ici pourront être rattachées à la mutuelle famille, dans « Protection sociale ».",
    },
    {
      cible: "adp-dossier-enregistrer",
      titre: "Enregistrer le dossier",
      texte: "Les boutons s'activent dès qu'un champ change. « Enregistrer » demande confirmation ; « Annuler » revient aux dernières valeurs enregistrées.",
    },
  ],
};

export const FICHE_DOCUMENTS_RH: FicheUtilisation = {
  id: "adp-documents-administratifs",
  module: MODULE,
  onglet: "Documents administratifs du salarié",
  chemin: "Administration du personnel > Dossier personnel, en bas de page",
  espace: "adp",
  page: "dossiers-personnels",
  rolesAutorises: ADMIN,
  services: SERVICE_RH,
  objectif: "Suivre les pièces attendues d'un salarié, vérifier ses dépôts et ajouter un document à sa place.",
  prerequis: ["Avoir ouvert le dossier personnel du salarié.", "Les types de documents, obligatoires ou non, sont réglés dans « Paramétrage » (RH / Admin)."],
  etapesProcess: [
    {
      titre: "Vérifier un document déposé par le salarié",
      etapes: ["Repérez le document « En attente de vérification ».", "Cliquez sur « Consulter » pour l'afficher.", "Cliquez sur « Valider », ou sur « Refuser » en indiquant le motif, puis sur « Confirmer le refus »."],
    },
    {
      titre: "Déposer un document pour le salarié",
      etapes: ["Cliquez sur « Déposer un document ».", "Choisissez la catégorie et le fichier. Pour « Autre justificatif », précisez le libellé.", "Cliquez sur « Déposer » : le document est validé à la date du jour."],
    },
  ],
  reglesEtBlocages: [
    "Formats acceptés : PDF, JPG et PNG, 10 Mo au maximum par fichier.",
    "Le motif est obligatoire pour refuser, et le salarié le voit.",
    "On ne peut pas valider ni refuser un document qui nous concerne : un autre gestionnaire doit le traiter.",
    "Seuls les types de documents actifs sont proposés au dépôt.",
    "Un document joint en réponse à une demande suit la même décision que cette demande.",
  ],
  actionsDisponibles: [
    { libelle: "Consulter", effet: "Affiche le document sous sa ligne, sans le télécharger." },
    { libelle: "Télécharger", effet: "Enregistre le fichier sur l'ordinateur." },
    { libelle: "Valider", effet: "Passe le document à « Validé » et prévient le salarié par une notification verte." },
    { libelle: "Refuser", effet: "Demande un motif, passe le document à « Refusé » et prévient le salarié par une notification rouge." },
    { libelle: "Déposer un document", effet: "Ajoute un document au dossier, validé aussitôt." },
  ],
  questionsFrequentes: [
    { question: "Pourquoi « Valider » est-il grisé sur un document ?", reponse: "Il s'agit de votre propre document : un autre gestionnaire doit le traiter." },
    { question: "Comment demander un document à un salarié ?", reponse: "Dans « Communication > Suivi document ». La demande arrive dans son « Mon dossier > Mes documents »." },
    { question: "Pourquoi le dépôt de mon fichier est-il refusé ?", reponse: "Il dépasse 10 Mo, est vide, ou n'est pas un PDF, un JPG ou un PNG." },
  ],
  sourceDonnees: ["Documents et fichiers : adp_documents", "Types de documents : Paramétrage"],
  droitsAcces: [...ACCES_RH, { profil: "Salarié concerné", acces: "Retrouve ses documents dans « Mon dossier > Mes documents »." }],
  motsCles: ["documents administratifs", "justificatif", "pièce obligatoire", "valider", "refuser", "motif", "PDF", "10 Mo"],
  visite: [
    {
      cible: "adp-dossier-documents",
      titre: "Documents administratifs",
      texte: "Les pièces attendues et celles déjà reçues. Validez un dépôt, ou refusez-le avec un motif que le salarié verra. Un document déposé ici par le service RH est validé aussitôt.",
    },
  ],
};

export const FICHE_CONTRAT: FicheUtilisation = {
  id: "adp-contrat",
  module: MODULE,
  onglet: "Contrat",
  chemin: "Administration du personnel > Contrat",
  espace: "adp",
  page: "contrats",
  rolesAutorises: ADMIN,
  services: SERVICE_RH,
  objectif: "Gérer les périodes de contrat d'un salarié : dates, poste, temps de travail, salaire, rattachements, période d'essai et ancienneté.",
  prerequis: [
    "Avoir sélectionné un salarié avec la recherche.",
    "Le service, le poste et le site voulus sont actifs dans « Paramétrage », et le cycle de travail existe dans la GTA.",
  ],
  etapesProcess: [
    {
      titre: "Créer une période de contrat",
      etapes: ["Cliquez sur « Nouvelle période ».", "Choisissez le type de contrat et saisissez la date de début.", "Complétez le poste, le temps de travail, le salaire et les rattachements.", "Cliquez sur « Enregistrer », puis sur « Oui, enregistrer »."],
    },
    {
      titre: "Corriger une période existante",
      etapes: ["Cliquez sur la période dans « Historique des périodes ».", "Modifiez les champs, puis cliquez sur « Enregistrer » : la période est remplacée, aucune n'est créée."],
    },
    {
      titre: "Renouveler un CDD",
      etapes: ["Affichez la période de CDD enregistrée.", "Cliquez sur « Renouvelable ».", "Saisissez la nouvelle date de fin, puis cliquez sur « Renouveler » : une nouvelle période commence le lendemain de l'ancienne fin."],
    },
    {
      titre: "Passer un CDD, un stage ou une alternance en CDI",
      etapes: ["Affichez la période enregistrée.", "Cliquez sur « Embauche CDI », puis sur « Oui, embaucher en CDI ».", "Une période de CDI sans date de fin est créée à la suite du contrat."],
    },
    {
      titre: "Enregistrer la sortie d'un salarié en CDI",
      etapes: ["Affichez la dernière période du salarié.", "Saisissez son dernier jour dans « Date de sortie » : démission, licenciement, rupture conventionnelle, retraite…", "Cliquez sur « Enregistrer », relisez l'avertissement, puis cliquez sur « Oui, enregistrer ».", "En cas d'erreur, corrigez la date ou effacez-la, puis enregistrez : l'accès est rétabli."],
    },
    {
      titre: "Reporter un contrat chez un autre salarié",
      etapes: ["Cliquez sur « Dupliquer / Copier la période ».", "Ouvrez l'autre salarié, puis cliquez sur « Nouvelle période » et sur « Coller la période ».", "Vérifiez les valeurs et les dates, puis cliquez sur « Enregistrer »."],
    },
  ],
  reglesEtBlocages: [
    "La date de début est obligatoire, et la date de fin ne peut pas la précéder.",
    "Pour un CDI, la date est celle de la sortie du salarié : elle se saisit sur sa dernière période et reste vide sans départ prévu. Les périodes précédentes sont closes par un avenant.",
    "Le motif de la sortie ne s'enregistre pas ici : passez par le module « Parcours », onglet « Sortie », qui remplit aussi cette date. En import en masse, la date de sortie d'un CDI est refusée : saisissez-la dans cet écran.",
    "L'ETP va de 0,01 à 1,00, avec deux décimales au plus.",
    "Le salarié ne peut pas être son propre manager, RH référent ou RRH référent. Les référents appartiennent au service RH.",
    "Période d'essai prévue en CDI : 2 mois (employé), 3 mois (TAM) ou 4 mois (cadre), renouvelable une fois pour la même durée. En CDD : 1 jour par semaine de contrat, au plus 2 semaines, ou 1 mois si le contrat dépasse 6 mois. En alternance : 45 jours. Aucune pour un stage. Une fin qui tombe un week-end, un jour férié ou une fermeture est reportée au jour ouvré suivant.",
    "Une embauche en CDI, un renouvellement ou un avenant reprend la fin d'essai d'origine, sans la recalculer.",
    "La date d'ancienneté manuelle, si elle est renseignée, prime sur la date d'embauche.",
    "« Renouvelable » et « Embauche CDI » restent grisés tant que la période n'est pas enregistrée.",
    "L'écran ne contrôle pas les chevauchements entre périodes de contrat : vérifiez les dates.",
    "La date de fin de la dernière période est reportée dans la fiche du salarié : le lendemain, il ne peut plus se connecter et quitte l'effectif. Corriger une période plus ancienne ne change pas cette date.",
    "Une date de fin qui daterait la sortie de plus de 3 ans est refusée : le dossier serait supprimé. Pour reprendre un historique, enregistrez d'abord la période la plus récente.",
    "Retour d'un ancien salarié : ajoutez une « Nouvelle période » sur son ancienne fiche. Son accès reste fermé jusqu'au premier jour de cette période, et sa sortie reste inscrite sur l'ancien contrat.",
    "Hors date de fin, la fiche du salarié suit la période en vigueur aujourd'hui. Une période future n'y est reportée qu'au premier enregistrement qui suit sa date de début.",
  ],
  actionsDisponibles: [
    { libelle: "Nouvelle période", effet: "Ouvre un formulaire vierge qui reprend le service, le poste, le cycle et les rattachements. Rien n'est créé avant « Enregistrer »." },
    { libelle: "Effectuer un avenant", effet: "Ouvre une fenêtre qui guide étape par étape, sur la dernière période." },
    { libelle: "Supprimer la période", effet: "Après confirmation, supprime définitivement la période affichée. Si elle venait d'un avenant, la précédente retrouve sa date de fin d'origine." },
    { libelle: "Dupliquer / Copier la période", effet: "Garde les valeurs en mémoire dans l'onglet du navigateur. N'enregistre rien." },
    { libelle: "Coller la période", effet: "Remplace les valeurs du formulaire affiché, à vérifier puis à enregistrer." },
    { libelle: "Renouvelable", effet: "Crée la période suivante d'un CDD, avec une nouvelle date de fin." },
    { libelle: "Embauche CDI", effet: "Crée une période de CDI à la suite d'un CDD, d'un stage ou d'une alternance." },
    { libelle: "Équipe", effet: "Affiche l'organigramme du salarié et ses référents RH." },
    { libelle: "Enregistrer", effet: "Après confirmation, enregistre la période et met à jour la fiche du salarié." },
    { libelle: "Annuler", effet: "Abandonne la saisie et revient aux valeurs enregistrées." },
  ],
  questionsFrequentes: [
    { question: "Faut-il modifier la période ou faire un avenant ?", reponse: "Modifiez la période pour corriger une erreur. Faites un avenant pour un vrai changement à une date donnée : l'historique est alors conservé." },
    { question: "Pourquoi la date de fin d'un CDI est-elle grisée ?", reponse: "La période affichée n'est pas la dernière : un avenant l'a close. Affichez la dernière période pour saisir la date de sortie." },
    { question: "Quand un salarié en fin de contrat perd-il son accès ?", reponse: "Le lendemain de la date de fin de sa dernière période : il garde son accès le dernier jour. Un renouvellement ou une embauche en CDI enregistrés avant cette date le maintiennent." },
    { question: "Pourquoi le poste voulu n'est-il pas dans la liste ?", reponse: "La liste ne montre que les postes actifs du service choisi. Un RH / Admin peut les gérer dans « Paramétrage »." },
    { question: "Que signifie « hors liste » à côté d'un manager ou d'un site ?", reponse: "La valeur est enregistrée mais n'est plus proposée : salarié sorti, autre service ou site désactivé. Elle est conservée tant que vous ne la changez pas." },
    { question: "Supprimer un avenant rétablit-il l'ancien contrat ?", reponse: "Oui : la période précédente retrouve sa date de fin d'origine." },
  ],
  sourceDonnees: ["Périodes de contrat : adp_periodes_contrat", "Postes, services et sites : Paramétrage", "Cycles de travail : GTA (gta_cycles_travail)", "Fiche mise à jour : table centrale des salariés (collaborateurs)"],
  droitsAcces: ACCES_RH,
  motsCles: ["contrat", "CDI", "CDD", "stage", "alternance", "période", "renouvellement", "embauche CDI", "période d'essai", "date de fin", "fin de contrat", "date de sortie", "retour d'un ancien salarié", "réembauche", "démission", "licenciement", "rupture conventionnelle", "retraite", "ancienneté", "ETP", "salaire brut", "manager", "RH référent", "cycle de travail"],
  visite: [
    {
      cible: "adp-contrat-accueil",
      titre: "Contrat",
      texte: "Recherchez un salarié pour afficher ses périodes de contrat et ses avenants. Relancez la visite fiche ouverte pour voir chaque bloc.",
    },
    {
      cible: "adp-contrat-actions",
      titre: "Agir sur les contrats",
      texte: "Créez une période, effectuez un avenant ou copiez un contrat vers un autre salarié. La suppression est définitive et demande toujours confirmation.",
    },
    {
      cible: "adp-contrat-dates",
      titre: "Dates et type de contrat",
      texte: "Pour un CDI, saisissez ici la date de sortie du salarié ; pour les autres contrats, la date de fin. Son accès est coupé le lendemain. Pour un CDD enregistré, « Renouvelable » et « Embauche CDI » créent la période suivante.",
    },
    {
      cible: "adp-contrat-poste",
      titre: "Poste et temps de travail",
      texte: "Service, poste, catégorie, cycle, ETP, salaire, manager et référents RH. Les postes proposés dépendent du service choisi.",
    },
    {
      cible: "adp-contrat-essai",
      titre: "Période d'essai",
      texte: "La fin est calculée d'après le contrat et la catégorie : 2, 3 ou 4 mois en CDI, moins en CDD et en alternance, puis reportée au jour ouvré suivant si besoin. Vous pouvez saisir une date manuelle ou, pour un CDI, prévoir le renouvellement.",
    },
    {
      cible: "adp-contrat-historique",
      titre: "Historique des périodes",
      texte: "Toutes les périodes, dans l'ordre. Cliquez sur une ligne pour l'afficher dans le formulaire.",
    },
  ],
};

/** Fenêtre ouverte depuis « Contrat » : décrite dans la visite par « Agir sur les contrats ». */
export const FICHE_AVENANT: FicheUtilisation = {
  id: "adp-contrat-avenant",
  module: MODULE,
  onglet: "Effectuer un avenant",
  chemin: "Administration du personnel > Contrat > Effectuer un avenant",
  espace: "adp",
  page: "contrats",
  rolesAutorises: ADMIN,
  services: SERVICE_RH,
  objectif: "Changer un élément du contrat à une date donnée, en gardant l'historique.",
  prerequis: ["Le salarié a au moins une période de contrat enregistrée.", "Aucune modification n'est en attente dans le formulaire."],
  etapesProcess: [
    {
      titre: "Effectuer un avenant",
      etapes: [
        "Cliquez sur « Effectuer un avenant ».",
        "Choisissez le motif : cycle horaire, rémunération, catégorie professionnelle, poste, service ou lieu de travail.",
        "Indiquez la nouvelle valeur.",
        "Saisissez la date d'effet, puis enregistrez.",
      ],
    },
  ],
  reglesEtBlocages: [
    "Un avenant porte sur un seul motif. Un changement de service inclut le changement de poste.",
    "Il s'applique toujours à la dernière période du salarié.",
    "La date d'effet doit être postérieure au début de cette période, sans dépasser la fin du contrat.",
    "La nouvelle valeur doit être différente de l'actuelle.",
    "La période actuelle se termine la veille de la date d'effet ; la nouvelle reprend tout le reste.",
    "Un changement de catégorie ajuste le statut : cadre pour la catégorie Cadre, non-cadre sinon.",
    "Après un avenant de cycle horaire sur un CDI ou un CDD, « Générer l'avenant » produit le document en PDF. Sa signature se suit dans le module « Parcours », onglet « Intégration ».",
  ],
  actionsDisponibles: [{ libelle: "Enregistrer (dans la fenêtre d'avenant)", effet: "Clôt la période actuelle et crée la suivante, marquée du motif de l'avenant." }],
  questionsFrequentes: [
    { question: "Comment changer à la fois le salaire et le poste ?", reponse: "Un avenant ne porte que sur un motif. Faites le premier avenant, puis ajustez la nouvelle période dans le formulaire." },
    { question: "Pourquoi ma date d'effet est-elle refusée ?", reponse: "Elle est antérieure ou égale au début de la période actuelle, ou dépasse la fin du contrat." },
    { question: "Comment annuler un avenant ?", reponse: "Affichez la période créée par l'avenant, puis cliquez sur « Supprimer la période »." },
  ],
  sourceDonnees: ["Périodes de contrat : adp_periodes_contrat"],
  droitsAcces: ACCES_RH,
  motsCles: ["avenant", "augmentation", "changement de poste", "mobilité", "changement de service", "date d'effet"],
  visite: [],
};

export const FICHE_EVENEMENT: FicheUtilisation = {
  id: "adp-evenement",
  module: MODULE,
  onglet: "Événement",
  chemin: "Administration du personnel > Événement",
  espace: "adp",
  page: "evenements",
  rolesAutorises: ADMIN,
  services: SERVICE_RH,
  objectif: "Consulter les absences validées d'un salarié, et corriger leurs dates ou les supprimer.",
  prerequis: ["Avoir sélectionné un salarié avec la recherche.", "L'absence a été validée dans la GTA."],
  etapesProcess: [
    {
      titre: "Corriger les dates d'une absence",
      etapes: ["Cliquez sur l'absence, puis sur « Modifier ».", "Changez les dates, puis cliquez sur « Appliquer les dates ».", "Cliquez sur « Enregistrer » : la correction est envoyée à la GTA."],
    },
    {
      titre: "Supprimer une absence",
      etapes: ["Cliquez sur l'absence, puis sur « Modifier ».", "Cliquez sur « Supprimer l'événement ».", "Cliquez sur « Enregistrer ». Avant cela, « Rétablir l'événement » annule la suppression."],
    },
  ],
  reglesEtBlocages: [
    "Seules les absences validées apparaissent ; le télétravail et les heures supplémentaires n'en font pas partie.",
    "On ne crée pas d'absence ici : elle se demande dans la GTA.",
    "Deux absences actives qui se chevauchent bloquent l'enregistrement.",
    "Une absence ne peut pas dépasser 366 jours, et sa fin ne peut pas précéder son début.",
    "Changer une date remet la demi-journée concernée en journée entière.",
    "Pour des congés payés, le solde du salarié est ajusté selon l'écart en jours ouvrés.",
    "Une absence supprimée et enregistrée reste visible, barrée, et ne peut plus être rétablie ici.",
    "La période ne peut pas être changée tant que des modifications sont en attente.",
  ],
  actionsDisponibles: [
    { libelle: "Période", effet: "Limite la liste à une période de contrat, ou affiche toutes les périodes." },
    { libelle: "Modifier", effet: "Ouvre la fenêtre de correction de l'absence sélectionnée. Rien n'est enregistré à ce stade." },
    { libelle: "Enregistrer", effet: "Applique toutes les corrections en attente, sans autre confirmation, et met à jour la GTA et le planning." },
    { libelle: "Annuler", effet: "Abandonne toutes les corrections en attente." },
  ],
  questionsFrequentes: [
    { question: "Pourquoi une absence n'apparaît-elle pas ?", reponse: "Elle n'est pas encore validée dans la GTA, elle est hors de la période choisie, ou il s'agit de télétravail ou d'heures supplémentaires." },
    { question: "Les congés payés sont-ils recrédités si je supprime l'absence ?", reponse: "Oui, le solde de congés payés est recrédité à l'enregistrement." },
    { question: "Pourquoi « Modifier » est-il grisé ?", reponse: "Aucune ligne n'est sélectionnée, ou l'absence a déjà été supprimée." },
    { question: "Que signifient les cases « Modifié » et « Supprimé » ?", reponse: "Elles signalent une correction faite par le service RH. Elles se cochent toutes seules." },
  ],
  sourceDonnees: ["Absences : GTA (gta_demandes)", "Trace des corrections : adp_evenements_suivi", "Solde de congés payés : table centrale des salariés (collaborateurs)"],
  droitsAcces: ACCES_RH,
  motsCles: ["événement", "absence", "congés payés", "arrêt maladie", "RTT", "corriger une absence", "supprimer une absence", "chevauchement", "GTA", "solde"],
  visite: [
    {
      cible: "adp-evenement-accueil",
      titre: "Événements",
      texte: "Recherchez un salarié pour consulter ses absences validées dans la GTA, hors télétravail. Relancez la visite fiche ouverte pour voir chaque bloc.",
    },
    {
      cible: "adp-evenement-actions",
      titre: "Choisir une période, corriger une absence",
      texte: "Filtrez par période de contrat. Sélectionnez une ligne, puis « Modifier » pour changer ses dates ou la supprimer.",
    },
    {
      cible: "adp-evenement-liste",
      titre: "Les absences du salarié",
      texte: "Les corrections restent en attente jusqu'à « Enregistrer ». La GTA et le solde de congés payés sont alors mis à jour. Deux absences ne peuvent pas se chevaucher.",
    },
  ],
};

export const FICHE_PROTECTION: FicheUtilisation = {
  id: "adp-protection-sociale",
  module: MODULE,
  onglet: "Protection sociale",
  chemin: "Administration du personnel > Protection sociale",
  espace: "adp",
  page: "protection-sociale",
  rolesAutorises: ADMIN,
  services: SERVICE_RH,
  objectif: "Suivre l'adhésion d'un salarié à la mutuelle et à la prévoyance, période par période.",
  prerequis: [
    "Avoir sélectionné un salarié avec la recherche.",
    "Les régimes et les motifs de dispense sont réglés dans « Paramétrage » (RH / Admin).",
    "Pour rattacher des ayants droit : conjoint et personnes à charge sont saisis dans « Dossier personnel ».",
  ],
  etapesProcess: [
    {
      titre: "Changer la couverture à une date donnée",
      etapes: ["Cliquez sur « Nouveau contrat ».", "Saisissez la date d'effet.", "Choisissez la mutuelle et la prévoyance.", "Cliquez sur « Enregistrer », puis confirmez : la période précédente se termine la veille."],
    },
    {
      titre: "Enregistrer une dispense de mutuelle",
      etapes: ["Créez une période avec « Nouveau contrat ».", "Choisissez « Non adhérent » pour la mutuelle, puis le motif de dispense.", "Enregistrez."],
    },
    {
      titre: "Rattacher un ayant droit",
      etapes: ["Choisissez un contrat de mutuelle avec famille.", "Cliquez sur « Ajouter un ayant droit » et choisissez la personne.", "Enregistrez."],
    },
  ],
  reglesEtBlocages: [
    "Une période réunit toujours la mutuelle et la prévoyance.",
    "La date d'effet est obligatoire, et deux périodes ne peuvent pas se chevaucher.",
    "Le motif est obligatoire pour un salarié non adhérent à la mutuelle.",
    "Le choix de l'option n'est demandé, et obligatoire, que pour un contrat de mutuelle avec option.",
    "Les ayants droit ne sont proposés que pour un contrat de mutuelle avec famille.",
    "La formule est obligatoire pour un salarié adhérent à la prévoyance.",
    "Un nouveau salarié reçoit automatiquement une première période : mutuelle et prévoyance standard, à sa date d'embauche.",
    "La période de contrat ne peut pas être changée tant qu'une saisie n'est pas enregistrée.",
  ],
  actionsDisponibles: [
    { libelle: "Nouveau contrat", effet: "Prépare une nouvelle période qui reprend la dernière couverture. Rien n'est créé avant « Enregistrer »." },
    { libelle: "Supprimer le contrat", effet: "Après confirmation, supprime définitivement la période. Si la précédente s'arrêtait la veille, elle est prolongée." },
    { libelle: "Copier le contrat", effet: "Garde en mémoire la mutuelle et la prévoyance, sans les dates." },
    { libelle: "Coller le contrat", effet: "Reporte la copie sur une nouvelle période. Chez un autre salarié, les ayants droit ne sont pas repris." },
    { libelle: "Enregistrer", effet: "Après confirmation, met à jour la période affichée, ou crée la nouvelle et clôt la précédente." },
    { libelle: "Annuler", effet: "Abandonne la saisie en cours." },
  ],
  questionsFrequentes: [
    { question: "Modifier la période ou créer un nouveau contrat ?", reponse: "Modifiez-la pour corriger une erreur. Utilisez « Nouveau contrat » si la couverture change à une date donnée." },
    { question: "Pourquoi aucun ayant droit n'est-il proposé ?", reponse: "Le conjoint et les personnes à charge doivent d'abord être saisis dans l'onglet « Dossier personnel »." },
    { question: "Où le salarié voit-il sa couverture ?", reponse: "Dans « Mon dossier », onglet « Informations », aux lignes Mutuelle et Prévoyance." },
    { question: "Que se passe-t-il si je supprime la dernière période ?", reponse: "La période précédente est prolongée si elle s'arrêtait la veille, pour éviter un trou de couverture." },
  ],
  sourceDonnees: ["Périodes d'adhésion : adp_protection_periodes", "Ayants droit : adp_protection_ayants_droit, à partir du dossier personnel", "Régimes et motifs : Paramétrage"],
  droitsAcces: [...ACCES_RH, { profil: "Salarié concerné", acces: "Voit le résumé de sa couverture en cours dans « Mon dossier »." }],
  motsCles: ["protection sociale", "mutuelle", "prévoyance", "adhésion", "dispense", "non adhérent", "ayants droit", "famille", "option", "date d'effet"],
  visite: [
    {
      cible: "adp-protection-accueil",
      titre: "Protection sociale",
      texte: "Recherchez un salarié pour afficher sa mutuelle et sa prévoyance. Relancez la visite fiche ouverte pour voir chaque bloc.",
    },
    {
      cible: "adp-protection-actions",
      titre: "Gérer les adhésions",
      texte: "« Nouveau contrat » prépare un changement de couverture à une date donnée : à l'enregistrement, la période précédente se termine la veille.",
    },
    {
      cible: "adp-protection-couverture",
      titre: "Mutuelle",
      texte: "Un salarié non adhérent doit avoir un motif de dispense. Les ayants droit viennent du dossier personnel et n'apparaissent qu'avec un contrat famille.",
    },
    {
      cible: "adp-protection-historique",
      titre: "Historique des adhésions",
      texte: "La période « En cours » et les précédentes. Cliquez sur une ligne pour l'afficher dans le formulaire.",
    },
  ],
};

/* ---------------------------------------------------------------- Écrans servis par l'ADP hors de ses onglets */

export const FICHE_ANNUAIRE: FicheUtilisation = {
  id: "adp-annuaire",
  module: MODULE,
  onglet: "Annuaire",
  chemin: "Barre supérieure > Annuaire",
  espace: "annuaire",
  page: "annuaire",
  rolesAutorises: ENCADRANTS,
  objectif: "Retrouver un salarié et consulter sa fiche.",
  prerequis: ["Avoir le profil Manager ou RH / Admin."],
  etapesProcess: [
    {
      titre: "Consulter la fiche d'un salarié",
      etapes: ["Saisissez un nom, un prénom, un matricule ou un poste.", "Affinez si besoin par service ou par type de contrat, et triez la liste.", "Cliquez sur le salarié : sa fiche s'ouvre dans un panneau, sans perdre la recherche."],
    },
  ],
  reglesEtBlocages: [
    "Un manager ne voit que son dossier et ceux de ses subordonnés directs.",
    "La liste affiche 10 salariés par page.",
    "Le salaire est masqué ; il ne s'affiche que sur demande.",
    "Le cycle de travail n'est modifiable dans la fiche que par un RH / Admin. Pour le reste, la fiche se consulte seulement.",
    "Les salariés qui ont une date de sortie sont placés en fin de liste dans le tri par défaut.",
  ],
  actionsDisponibles: [
    { libelle: "Réinitialiser", effet: "Efface la recherche et les filtres ; le tri est conservé." },
    { libelle: "Afficher (Rémunération)", effet: "Affiche le salaire brut mensuel du salarié ouvert ; « Masquer » le cache à nouveau." },
    { libelle: "Équipe", effet: "Affiche l'organigramme et les référents RH, avec un accès à la messagerie interne." },
    { libelle: "Accéder au dossier contrat du salarié", effet: "Ouvre l'onglet « Contrat » de l'ADP. Visible seulement pour les profils qui y ont accès." },
    { libelle: "Enregistrer (Cycle de travail)", effet: "RH / Admin seulement : change aussitôt le cycle de travail du salarié." },
  ],
  questionsFrequentes: [
    { question: "Je suis manager, pourquoi un collègue n'apparaît-il pas ?", reponse: "Vous ne voyez que vous-même et les salariés dont vous êtes le manager direct." },
    { question: "Je suis collaborateur, où est l'annuaire ?", reponse: "Il est réservé aux managers et aux RH / Admin. Votre équipe est visible dans « Mon dossier », avec « Mon équipe »." },
    { question: "Peut-on corriger une fiche depuis l'annuaire ?", reponse: "Non, sauf le cycle de travail pour un RH / Admin. Le reste se modifie dans l'Administration du personnel." },
  ],
  sourceDonnees: ["Table centrale des salariés (collaborateurs)"],
  droitsAcces: [
    { profil: "Collaborateur", acces: "Aucun accès : il est renvoyé vers « Mon dossier »." },
    { profil: "Manager", acces: "Son dossier et ceux de ses subordonnés directs, salaire compris sur demande." },
    { profil: "RH / Admin", acces: "Tous les salariés." },
  ],
  motsCles: ["annuaire", "rechercher un collègue", "équipe", "fiche salarié", "filtre", "service", "organigramme", "salaire"],
  visite: [
    {
      cible: "adp-annuaire-filtres",
      titre: "Rechercher et filtrer",
      texte: "Cherchez par nom, prénom, matricule ou poste, puis filtrez par service ou type de contrat. Un manager ne voit que son dossier et son équipe directe.",
    },
    {
      cible: "adp-annuaire-liste",
      titre: "Ouvrir une fiche",
      texte: "Cliquez sur un salarié : sa fiche s'ouvre dans un panneau, avec son contrat, ses soldes et son équipe. Votre recherche est conservée.",
    },
  ],
};

/** « Mon dossier » : présentation commune à ses trois onglets. */
export const FICHE_MON_DOSSIER: FicheUtilisation = {
  id: "mon-dossier",
  module: MODULE,
  onglet: "Mon dossier",
  chemin: "Menu du profil (votre nom) > Mon dossier",
  espace: "mon-dossier",
  page: null,
  rolesAutorises: TOUS,
  objectif: "Consulter ses informations administratives et échanger ses documents avec le service RH.",
  prerequis: ["Être connecté."],
  etapesProcess: [
    { titre: "Ouvrir son dossier", etapes: ["Cliquez sur votre nom, puis sur « Mon dossier ».", "Choisissez « Informations », « Mes documents » ou « Mon espace »."] },
  ],
  reglesEtBlocages: ["Chacun ne voit que son propre dossier.", "Une pastille orange sur « Mes documents » signale un document demandé ou refusé."],
  actionsDisponibles: [
    { libelle: "Informations", effet: "Affiche votre fiche." },
    { libelle: "Mes documents", effet: "Affiche vos documents en 3 vues. L'ouverture marque comme lues les notifications de documents validés." },
    { libelle: "Mon espace", effet: "Affiche votre checklist d'intégration et l'historique des validations." },
    { libelle: "Visite guidée", effet: "Présente l'écran en lecture seule : aucune notification n'est marquée comme lue par la visite." },
  ],
  questionsFrequentes: [
    { question: "Qui peut voir mon dossier ?", reponse: "Vous, le service RH, les RH / Admin et, pour votre fiche, votre manager direct. Vos documents ne sont pas visibles par votre manager." },
  ],
  sourceDonnees: ["Table centrale des salariés (collaborateurs)", "Notifications du salarié connecté"],
  droitsAcces: ACCES_PERSONNEL,
  motsCles: ["mon dossier", "profil", "mes informations", "mes documents", "pastille orange"],
  visite: [
    {
      cible: "mon-dossier-onglets",
      titre: "Trois onglets",
      texte: "« Informations » présente votre fiche. « Mes documents » sert à échanger vos justificatifs avec le service RH ; une pastille orange signale une action attendue. « Mon espace » réunit votre checklist d'intégration.",
    },
  ],
};

export const FICHE_INFORMATIONS: FicheUtilisation = {
  id: "mon-dossier-informations",
  module: MODULE,
  onglet: "Informations",
  chemin: "Mon dossier > Informations",
  espace: "mon-dossier",
  page: "informations",
  rolesAutorises: TOUS,
  objectif: "Consulter son identité, son contrat, sa rémunération, ses soldes, sa couverture sociale et son équipe.",
  prerequis: ["Être connecté."],
  etapesProcess: [
    { titre: "Voir son salaire", etapes: ["Allez à la section « Rémunération ».", "Cliquez sur « Afficher », puis sur « Masquer » une fois la lecture terminée."] },
    { titre: "Contacter son équipe ou ses référents RH", etapes: ["Cliquez sur « Mon équipe ».", "Cliquez sur une personne, puis sur « Envoyer un mail »."] },
  ],
  reglesEtBlocages: [
    "Cet écran se consulte seulement, sauf le cycle de travail, modifiable par un RH / Admin.",
    "Le salaire est masqué à l'ouverture.",
    "L'ancienneté suit la date d'ancienneté fixée par le service RH ou, à défaut, la date d'embauche.",
  ],
  actionsDisponibles: [
    { libelle: "Afficher / Masquer (Rémunération)", effet: "Affiche ou cache votre salaire brut mensuel." },
    { libelle: "Mon équipe", effet: "Ouvre l'organigramme : manager, collègues, collaborateurs encadrés et référents RH." },
    { libelle: "Envoyer un mail", effet: "Ouvre la messagerie interne avec le destinataire déjà renseigné. Rien n'est envoyé." },
  ],
  questionsFrequentes: [
    { question: "Une information est fausse, comment la corriger ?", reponse: "Signalez-la au service RH, avec un ticket dans « Mes échanges > Mes tickets ». Vous ne pouvez pas la modifier vous-même." },
    { question: "Où voir ma mutuelle ?", reponse: "Dans la section « Identité », aux lignes Mutuelle et Prévoyance." },
    { question: "Où voir mes congés restants ?", reponse: "Dans « Temps de travail et soldes ». Le détail et les demandes se trouvent dans la GTA." },
  ],
  sourceDonnees: ["Table centrale des salariés (collaborateurs)", "Couverture en cours : adp_protection_periodes", "Référents RH : adp_periodes_contrat"],
  droitsAcces: ACCES_PERSONNEL,
  motsCles: ["ma fiche", "mon salaire", "mon contrat", "ancienneté", "solde congés payés", "solde RTT", "mutuelle", "mon manager", "mon équipe"],
  visite: [
    {
      cible: "mon-dossier-fiche",
      titre: "Votre fiche",
      texte: "Votre poste, votre ancienneté et votre contrat. « Mon équipe », quand il est proposé, ouvre l'organigramme avec vos référents RH.",
    },
    {
      cible: "mon-dossier-remuneration",
      titre: "Votre rémunération",
      texte: "Le salaire reste masqué tant que vous ne cliquez pas sur « Afficher ». La visite ne l'affiche pas.",
    },
    {
      cible: "mon-dossier-soldes",
      titre: "Temps de travail et soldes",
      texte: "Votre temps de travail, votre cycle, et vos soldes de congés payés et de RTT.",
    },
  ],
};

export const FICHE_SYNTHESE: FicheUtilisation = {
  id: "mon-dossier-documents-synthese",
  module: MODULE,
  onglet: "Synthèse",
  chemin: "Mon dossier > Mes documents > Synthèse",
  espace: "mon-dossier",
  page: "synthese",
  rolesAutorises: TOUS,
  objectif: "Voir d'un coup d'œil où en est chaque document.",
  prerequis: ["Les types de documents attendus sont réglés par les RH / Admin."],
  etapesProcess: [
    { titre: "Savoir quels documents fournir", etapes: ["Lisez les premières lignes : ce qui demande une action est en tête.", "Cliquez sur « Demandes » ou « Dépôts », en bout de ligne, pour agir."] },
  ],
  reglesEtBlocages: [
    "Chaque ligne suit le dernier dépôt ou la dernière demande du service RH.",
    "« À fournir » : pièce obligatoire jamais déposée. « Non déposé » : pièce facultative.",
    "« En attente » : vérification en cours, ou réponse attendue de votre part. Le détail de la ligne le précise.",
  ],
  actionsDisponibles: [
    { libelle: "Déposer un document", effet: "Ouvre la vue « Dépôts »." },
    { libelle: "Demandes / Dépôts (en bout de ligne)", effet: "Ouvre la vue où consulter ou traiter ce document." },
  ],
  questionsFrequentes: [
    { question: "Que veut dire « À jour » ?", reponse: "Votre dernier document de ce type a été validé par le service RH." },
    { question: "Un document est refusé, que faire ?", reponse: "Lisez le motif dans la vue indiquée en bout de ligne, puis déposez un nouveau document ou répondez à nouveau." },
  ],
  sourceDonnees: ["Documents : adp_documents", "Demandes : adp_demandes_documents", "Types de documents : Paramétrage"],
  droitsAcces: ACCES_PERSONNEL,
  motsCles: ["synthèse", "statut", "à fournir", "en attente", "à jour", "refusé", "pièce obligatoire"],
  visite: [
    {
      cible: "mon-dossier-vues",
      titre: "Mes documents, en 3 vues",
      texte: "« Synthèse » résume tout, « Demandes » réunit ce que le service RH attend de vous, et « Dépôts » vos envois.",
    },
    {
      cible: "mon-dossier-synthese",
      titre: "Où en est chaque document",
      texte: "Un statut par type de document. Ce qui demande une action est en tête, avec un lien vers la bonne vue.",
    },
  ],
};

export const FICHE_DEMANDES: FicheUtilisation = {
  id: "mon-dossier-documents-demandes",
  module: MODULE,
  onglet: "Demandes",
  chemin: "Mon dossier > Mes documents > Demandes",
  espace: "mon-dossier",
  page: "demandes",
  rolesAutorises: TOUS,
  objectif: "Répondre aux documents demandés par le service RH.",
  prerequis: ["Le service RH vous a envoyé une demande."],
  etapesProcess: [
    { titre: "Répondre à une demande", etapes: ["Lisez les précisions du service RH.", "Joignez le fichier, écrivez une réponse, ou les deux.", "Cliquez sur « Envoyer ma réponse »."] },
  ],
  reglesEtBlocages: [
    "Il faut un fichier ou une réponse écrite.",
    "Fichier PDF, JPG ou PNG, 10 Mo au maximum ; réponse de 1 000 caractères au plus.",
    "On ne peut répondre que si la demande est « En attente » ou « Refusé ».",
    "Une demande ou un refus non lu apparaît sur fond orange.",
  ],
  actionsDisponibles: [
    { libelle: "Envoyer ma réponse", effet: "Transmet la réponse au service RH, qui est prévenu. La demande passe à « Déposé »." },
    { libelle: "Prévisualiser", effet: "Affiche le fichier que vous avez envoyé." },
    { libelle: "Télécharger", effet: "Enregistre ce fichier sur l'ordinateur." },
    { libelle: "Marquer lu", effet: "Retire le fond orange et la notification, sans répondre." },
  ],
  questionsFrequentes: [
    { question: "Ma réponse a été refusée, puis-je recommencer ?", reponse: "Oui : lisez le motif, puis répondez à nouveau sous la même demande." },
    { question: "Je n'ai pas le document demandé, que faire ?", reponse: "Répondez par écrit, sans fichier, pour l'expliquer au service RH." },
  ],
  sourceDonnees: ["Demandes : adp_demandes_documents", "Fichiers joints : adp_documents"],
  droitsAcces: ACCES_PERSONNEL,
  motsCles: ["demande de document", "répondre", "service RH", "refus", "motif", "pièce jointe"],
  visite: [
    {
      cible: "mon-dossier-demandes",
      titre: "Les demandes du service RH",
      texte: "Répondez à chaque demande avec un fichier, un message, ou les deux. En cas de refus, le motif s'affiche et vous pouvez répondre à nouveau.",
    },
  ],
};

export const FICHE_DEPOTS: FicheUtilisation = {
  id: "mon-dossier-documents-depots",
  module: MODULE,
  onglet: "Dépôts",
  chemin: "Mon dossier > Mes documents > Dépôts",
  espace: "mon-dossier",
  page: "depots",
  rolesAutorises: TOUS,
  objectif: "Envoyer un justificatif au service RH et suivre sa vérification.",
  prerequis: ["Avoir le document en PDF, JPG ou PNG."],
  etapesProcess: [
    { titre: "Déposer un justificatif", etapes: ["Cliquez sur « Déposer un document ».", "Choisissez la catégorie et le fichier. Pour « Autre justificatif », précisez le libellé.", "Ajoutez un message si besoin, puis cliquez sur « Déposer »."] },
  ],
  reglesEtBlocages: [
    "Fichier PDF, JPG ou PNG, 10 Mo au maximum.",
    "Un document déposé est vérifié par le service RH avant d'être validé.",
    "Un document validé, ou joint à une demande en cours de vérification, ne peut plus être supprimé.",
    "Votre certificat de travail y est rangé, déjà validé, à l'enregistrement de votre sortie, ou 7 jours avant la fin d'un CDD ou d'une alternance.",
  ],
  actionsDisponibles: [
    { libelle: "Déposer un document", effet: "Envoie le fichier ; vos référents RH sont prévenus." },
    { libelle: "Consulter", effet: "Affiche le document sous sa ligne." },
    { libelle: "Télécharger", effet: "Enregistre le fichier sur l'ordinateur." },
    { libelle: "Supprimer", effet: "Après confirmation, supprime définitivement un document non validé." },
  ],
  questionsFrequentes: [
    { question: "Pourquoi ne puis-je pas supprimer mon document ?", reponse: "Il est déjà validé, ou il répond à une demande du service RH en cours de vérification." },
    { question: "Comment savoir si mon document est accepté ?", reponse: "Vous recevez une notification, et son statut passe à « Validé » ou « Refusé »." },
  ],
  sourceDonnees: ["Documents et fichiers : adp_documents"],
  droitsAcces: [...ACCES_PERSONNEL, { profil: "RH / Admin et service RH", acces: "Vérifient ces documents depuis le dossier personnel ou « Communication > Suivi document »." }],
  motsCles: ["déposer", "justificatif", "pièce d'identité", "RIB", "domicile", "transport", "PDF", "10 Mo", "supprimer", "certificat de travail"],
  visite: [
    {
      cible: "mon-dossier-depots",
      titre: "Vos dépôts",
      texte: "« Déposer un document » envoie un justificatif au service RH. Suivez ici sa vérification ; tant qu'il n'est pas validé, vous pouvez en général le supprimer.",
    },
  ],
};

export const FICHE_ESPACE: FicheUtilisation = {
  id: "mon-dossier-espace",
  module: MODULE,
  onglet: "Mon espace",
  chemin: "Mon dossier > Mon espace",
  espace: "mon-dossier",
  page: "espace",
  rolesAutorises: TOUS,
  objectif: "Suivre sa checklist d'intégration et valider ce que l'on a reçu.",
  prerequis: ["Être connecté."],
  etapesProcess: [
    { titre: "Valider un élément reçu", etapes: ["Ouvrez « Mon dossier », puis « Mon espace ».", "Cochez l'élément que vous avez bien reçu : badge, PC, accès, souris, casque ou EPI.", "Retrouvez-le dans « Historique des validations », en bas de la page."] },
  ],
  reglesEtBlocages: [
    "La liste est partagée avec le service RH : chacun voit les validations de l'autre.",
    "Vous pouvez décocher un élément que vous avez validé vous-même, pas une remise validée par le service RH.",
    "La journée d'intégration est fixée par le service RH et inscrite dans votre planning. Elle se valide à partir du jour prévu.",
  ],
  actionsDisponibles: [
    { libelle: "Case à cocher d'un élément", effet: "Enregistre la réception à la date du jour." },
  ],
  questionsFrequentes: [
    { question: "Où voir ma journée d'intégration ?", reponse: "Dans « Mon dossier > Mon espace », et dans « Mon planning » de la GTA à la date prévue." },
    { question: "J'ai coché un élément par erreur, que faire ?", reponse: "Décochez-le : il repasse en attente. Si la remise a été validée par le service RH, signalez-lui l'erreur." },
  ],
  sourceDonnees: ["Checklist : parcours_integration_elements", "Journée d'intégration : parcours_journees_integration"],
  droitsAcces: ACCES_PERSONNEL,
  motsCles: ["mon espace", "checklist", "intégration", "badge", "matériel", "PC", "casque", "EPI", "journée d'intégration", "reçu"],
  visite: [
    {
      cible: "mon-dossier-checklist",
      titre: "Votre checklist d'intégration",
      texte: "Cochez ce que vous avez bien reçu : le service RH le voit aussitôt. La journée d'intégration est aussi dans votre planning.",
    },
    {
      cible: "integration-historique",
      titre: "L'historique des validations",
      texte: "Chaque élément validé est repris ici, avec sa date de remise et la personne qui l'a validé.",
    },
  ],
};

/** Toutes les fiches, dans l'ordre d'affichage et de visite. */
export const FICHES_ADP: FicheUtilisation[] = [
  FICHE_MODULE,
  FICHE_DOSSIER,
  FICHE_DOCUMENTS_RH,
  FICHE_CONTRAT,
  FICHE_AVENANT,
  FICHE_EVENEMENT,
  FICHE_PROTECTION,
  FICHE_ANNUAIRE,
  FICHE_MON_DOSSIER,
  FICHE_INFORMATIONS,
  FICHE_SYNTHESE,
  FICHE_DEMANDES,
  FICHE_DEPOTS,
  FICHE_ESPACE,
];

/** Étape telle que jouée par `VisiteGuidee` ; `page` null : bloc présent sur toutes les pages de l'espace. */
export type EtapeParcours = EtapeVisite & { page: PageVisite | null };

/** Fiches ouvertes au profil connecté : mêmes règles que le menu (rôle, ou service RH). */
export const fichesPour = (role: RoleFiche, service: string): FicheUtilisation[] =>
  FICHES_ADP.filter((f) => f.rolesAutorises.includes(role) || (f.services ?? []).includes(service));

/** Visite d'un espace pour le profil connecté : aucune étape ne vise un écran qu'il ne peut pas ouvrir. */
export const construireVisite = (espace: EspaceVisite, role: RoleFiche, service: string): EtapeParcours[] =>
  fichesPour(role, service)
    .filter((f) => f.espace === espace)
    .flatMap((f) => f.visite.map((e) => ({ ...e, page: f.page })));
