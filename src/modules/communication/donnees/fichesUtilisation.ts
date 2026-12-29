/*
 * Fiches d'utilisation de la Communication : source unique de la « Visite guidée » (champ `visite`) et de la base de connaissances du
 * futur assistant. Texte seul, sans import ni donnée personnelle : lisible par un script comme par le navigateur.
 * Miroir lisible : docs/FICHES_UTILISATION_COMMUNICATION.md.
 */

export type RoleFiche = "COLLABORATEUR" | "MANAGER" | "RH_ADMIN";
export const LIBELLES_ROLE: Record<RoleFiche, string> = { COLLABORATEUR: "Collaborateur", MANAGER: "Manager", RH_ADMIN: "RH / Admin" };

/** `cible` : attribut `data-tour` du bloc montré. `roles` : profils concernés ; absent : même accès que la fiche. */
export type EtapeVisite = { cible: string; titre: string; texte: string; roles?: RoleFiche[] };

/** Écrans du module, tels que les distingue la visite (voir `ecran.ts`). */
export type EcranCommunication = "tickets" | "tickets-clotures" | "ticket" | "documents" | "documents-salarie" | "documents-attente" | "documents-terminees" | "documents-traites";

/** Adresse que la visite peut ouvrir ; null : écran propre à un élément, présenté seulement si la visite est lancée depuis lui. */
export const ADRESSES: Record<EcranCommunication, string | null> = {
  tickets: "/communication/tickets",
  "tickets-clotures": "/communication/tickets?onglet=clotures",
  // L'ouverture d'un ticket marque ses notifications comme lues.
  ticket: null,
  documents: "/communication/documents",
  // Propre à un salarié : présenté seulement depuis cet écran.
  "documents-salarie": null,
  "documents-attente": "/communication/documents?demandes=attente",
  "documents-terminees": "/communication/documents?demandes=terminees",
  "documents-traites": "/communication/documents?onglet=termine",
};

export type FicheUtilisation = {
  /** Identifiant stable. */
  id: string;
  module: "Communication";
  /** Libellé exact dans l'interface ; null : fiche générale du module. */
  onglet: string | null;
  chemin: string;
  /** Écran qui porte les blocs de la fiche ; null : blocs présents sur tous les écrans du module. */
  ecran: EcranCommunication | null;
  rolesAutorises: RoleFiche[];
  /** Services qui y accèdent aussi, quel que soit le profil, comme dans `menu.ts`. */
  services: string[];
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
};

/** Même accès pour tout le module (`accesCommunication`). */
const ACCES = { module: "Communication" as const, rolesAutorises: ["RH_ADMIN"] as RoleFiche[], services: ["RH"] };
const ADMIN: RoleFiche[] = ["RH_ADMIN"];
const PREREQUIS = "Avoir le profil RH / Admin ou appartenir au service RH.";
const AUCUN_ACCES = { profil: "Autres salariés et managers", acces: "Aucun accès : ils sont renvoyés à l'accueil." };
const DROITS_TICKETS = [
  { profil: "Service RH", acces: "Tickets des salariés dont il est RH référent ou RRH référent sur le contrat en vigueur." },
  { profil: "RH / Admin", acces: "En plus : tickets de toute l'entreprise, avec « Tous »." },
  AUCUN_ACCES,
];
const DROITS_DEMANDES = [
  { profil: "Service RH", acces: "Ses propres demandes, et celles des salariés dont il est RH référent ou RRH référent." },
  { profil: "RH / Admin", acces: "En plus : demandes de toute l'entreprise, avec « Tous »." },
  AUCUN_ACCES,
];
const DROITS_JUSTIFICATIFS = [
  { profil: "Service RH", acces: "Documents des salariés dont il est RH référent ou RRH référent sur le contrat en vigueur." },
  { profil: "RH / Admin", acces: "En plus : documents de toute l'entreprise, avec « Tous »." },
  AUCUN_ACCES,
];
const SOURCE_REFERENTS = "Référents : période de contrat en vigueur (adp_periodes_contrat)";
const SOURCE_SALARIES = "Salariés et services (collaborateurs)";
const SOURCES_DEMANDES = ["Demandes et réponses (adp_demandes_documents)", "Fichiers joints (adp_documents)", SOURCE_REFERENTS, SOURCE_SALARIES];
const SOURCES_JUSTIFICATIFS = ["Documents et fichiers (adp_documents)", SOURCE_REFERENTS, SOURCE_SALARIES];

/** Toutes les fiches, dans l'ordre d'affichage et de visite. */
export const FICHES_COMMUNICATION: FicheUtilisation[] = [
  {
    ...ACCES,
    id: "communication",
    onglet: null,
    chemin: "Menu latéral > Communication",
    ecran: null,
    objectif: "Répondre aux questions des salariés, et leur demander ou vérifier des documents.",
    prerequis: [PREREQUIS, "Être RH référent ou RRH référent de salariés, sur leur contrat en vigueur, pour voir leurs tickets et leurs documents."],
    etapesProcess: [
      {
        titre: "Traiter ce qui attend une action",
        etapes: [
          "Repérez la pastille orange sur « Suivi ticket » ou « Suivi document ».",
          "Ouvrez l'onglet, puis la ligne sur fond orange.",
          "Répondez au ticket, ou validez ou refusez le document.",
        ],
      },
      {
        titre: "Faire une demande pour vous-même",
        etapes: ["Ouvrez « Suivi ticket », puis cliquez sur « Nouvelle demande », en haut à droite.", "Choisissez la catégorie, puis saisissez l'objet et le message.", "Cliquez sur « Ouvrir le ticket »."],
      },
    ],
    reglesEtBlocages: [
      "Par défaut, chacun voit les salariés dont il est RH référent ou RRH référent sur le contrat en vigueur. Si le référent change, l'accès change aussi.",
      "La pastille orange compte vos notifications non lues, pas tous les éléments à traiter.",
      "Un salarié sans référent ne déclenche aucune notification : un RH / Admin le retrouve avec « Tous ».",
      "Un message de collègue n'arrive pas ici, mais dans « Mes échanges ».",
      "« Nouvelle demande » se trouve dans « Suivi ticket » seulement. Elle ouvre un ticket en votre nom, jamais à la place d'un salarié.",
    ],
    actionsDisponibles: [
      { libelle: "Suivi ticket", effet: "Ouvre les tickets des salariés suivis." },
      { libelle: "Suivi document", effet: "Ouvre les demandes de documents et les justificatifs déposés." },
      { libelle: "Nouvelle demande", effet: "Dans « Suivi ticket » : ouvre le formulaire de ticket sur place, pour votre propre demande au service RH." },
      { libelle: "Visite guidée", effet: "Présente les écrans ouverts à votre compte, sans rien enregistrer ni marquer comme lu." },
    ],
    questionsFrequentes: [
      { question: "Où est mon propre ticket ?", reponse: "Dans « Mes échanges > Mes tickets », même s'il a été créé avec « Nouvelle demande ». Il n'apparaît jamais dans « Suivi ticket »." },
      { question: "Pourquoi un salarié n'apparaît-il pas ?", reponse: "Vous n'êtes pas son RH référent ni son RRH référent. Vérifiez son contrat ; un RH / Admin peut aussi choisir « Tous »." },
    ],
    sourceDonnees: ["Tickets (adp_tickets)", "Documents et demandes (adp_documents, adp_demandes_documents)", "Pastilles : notifications non lues (alertes)", SOURCE_REFERENTS],
    droitsAcces: [
      { profil: "Service RH", acces: "Salariés dont il est RH référent ou RRH référent." },
      { profil: "RH / Admin", acces: "En plus : toute l'entreprise, avec « Tous »." },
      AUCUN_ACCES,
    ],
    motsCles: ["communication", "ticket", "document", "RH référent", "RRH référent", "pastille orange", "notification", "nouvelle demande"],
    visite: [
      {
        cible: "communication-onglets",
        titre: "Les deux onglets",
        texte: "« Suivi ticket » pour les questions des salariés, « Suivi document » pour leurs pièces. Une pastille orange compte vos notifications non lues.",
      },
    ],
  },
  {
    ...ACCES,
    id: "communication-tickets",
    onglet: "Suivi ticket > En cours",
    chemin: "Communication > Suivi ticket > En cours",
    ecran: "tickets",
    objectif: "Trouver les tickets ouverts des salariés et repérer ceux qui attendent une réponse.",
    prerequis: [PREREQUIS, "Être référent du salarié, ou être RH / Admin et choisir « Tous »."],
    etapesProcess: [
      {
        titre: "Trouver un ticket à traiter",
        etapes: ["Restez sur « En cours ».", "Repérez les lignes sur fond orange : elles contiennent un message non lu.", "Cliquez sur la ligne pour ouvrir l'échange."],
      },
    ],
    reglesEtBlocages: [
      "« Ouvert » : aucune réponse du service RH. « En attente de réponse » : le service RH a répondu. « En cours » : le salarié a répondu à son tour.",
      "Le statut change seul, à chaque réponse : il ne se choisit pas à la main.",
      "Le ticket mis à jour en dernier est en tête. La liste affiche 10 tickets par page.",
      "Votre propre ticket n'apparaît jamais ici.",
      "Le service RH n'ouvre pas de ticket à la place d'un salarié.",
    ],
    actionsDisponibles: [
      { libelle: "En cours / Clôturés", effet: "Change de liste. Le nombre indique le total dans le périmètre affiché." },
      { libelle: "Mes salariés / Tous", effet: "RH / Admin seulement : élargit la liste à toute l'entreprise." },
      { libelle: "Clic sur une ligne", effet: "Ouvre le ticket et marque ses notifications comme lues, pour vous seul." },
    ],
    questionsFrequentes: [
      { question: "Que veut dire le fond orange ?", reponse: "Un message n'a pas encore été lu par vous. Il disparaît quand vous ouvrez le ticket." },
      { question: "Comment changer le statut d'un ticket ?", reponse: "Répondez : il passe à « En attente de réponse ». Seule la clôture se décide à la main." },
      { question: "Peut-on ajouter une catégorie ?", reponse: "Oui, un RH / Admin la crée dans « Paramétrage »." },
    ],
    sourceDonnees: ["Tickets (adp_tickets)", "Messages non lus : notifications (alertes)", "Catégories : Paramétrage", SOURCE_REFERENTS, SOURCE_SALARIES],
    droitsAcces: DROITS_TICKETS,
    motsCles: ["ticket", "question", "en cours", "ouvert", "en attente de réponse", "statut", "non lu", "catégorie"],
    visite: [
      {
        cible: "communication-nouvelle-demande",
        titre: "Nouvelle demande",
        texte: "Pour poser votre propre question au service RH. Le formulaire s'ouvre ici même ; vous suivez ensuite la réponse dans « Mes échanges ».",
      },
      { cible: "communication-tickets-statuts", titre: "En cours ou clôturés", texte: "Les tickets à suivre sont dans « En cours ». Un ticket clôturé change de liste." },
      { cible: "communication-tickets-perimetre", titre: "Mes salariés ou tous", texte: "« Mes salariés » montre ceux dont vous êtes référent. « Tous » élargit à l'entreprise.", roles: ADMIN },
      {
        cible: "communication-tickets-liste",
        titre: "Les tickets à suivre",
        texte: "Un fond orange signale un message non lu. Cliquer sur une ligne ouvre l'échange et le marque comme lu : la visite ne l'ouvre donc pas.",
      },
    ],
  },
  {
    ...ACCES,
    id: "communication-tickets-clotures",
    onglet: "Suivi ticket > Clôturés",
    chemin: "Communication > Suivi ticket > Clôturés",
    ecran: "tickets-clotures",
    objectif: "Relire les échanges terminés.",
    prerequis: [PREREQUIS, "Être référent du salarié, ou être RH / Admin et choisir « Tous »."],
    etapesProcess: [{ titre: "Relire un ancien échange", etapes: ["Cliquez sur « Clôturés ».", "Cliquez sur la ligne du ticket.", "Relisez les messages et ouvrez les pièces jointes si besoin."] }],
    reglesEtBlocages: [
      "Un ticket clôturé est en lecture seule et ne peut pas être rouvert.",
      "Le ticket clôturé en dernier est en tête. La liste affiche 10 tickets par page.",
    ],
    actionsDisponibles: [{ libelle: "Clic sur une ligne", effet: "Ouvre l'historique du ticket, en lecture seule." }],
    questionsFrequentes: [
      { question: "Comment rouvrir un ticket clôturé ?", reponse: "Ce n'est pas possible. Le salarié ouvre un nouveau ticket dans « Mes échanges > Mes tickets »." },
      { question: "Qui a pu clôturer le ticket ?", reponse: "Le salarié lui-même, ou le service RH." },
    ],
    sourceDonnees: ["Tickets (adp_tickets)", SOURCE_REFERENTS, SOURCE_SALARIES],
    droitsAcces: DROITS_TICKETS,
    motsCles: ["ticket clôturé", "archive", "historique", "rouvrir", "lecture seule"],
    visite: [{ cible: "communication-tickets-liste", titre: "Les tickets clôturés", texte: "L'historique reste consultable, en lecture seule. Un ticket clôturé ne peut pas être rouvert." }],
  },
  {
    ...ACCES,
    id: "communication-ticket",
    onglet: "Suivi ticket > Détail d'un ticket",
    chemin: "Communication > Suivi ticket > clic sur un ticket",
    ecran: "ticket",
    objectif: "Lire l'échange avec le salarié, lui répondre et clôturer son ticket.",
    prerequis: [PREREQUIS, "Être RH référent ou RRH référent du salarié, ou RH / Admin."],
    etapesProcess: [
      {
        titre: "Répondre à un salarié",
        etapes: ["Lisez l'échange.", "Saisissez votre message sous « Répondre ».", "Ajoutez un fichier avec « Joindre un fichier », si besoin.", "Cliquez sur « Envoyer »."],
      },
      { titre: "Clôturer un ticket", etapes: ["Vérifiez que la question est réglée.", "Cliquez sur « Clôturer le ticket ».", "Confirmez avec « Oui, clôturer »."] },
    ],
    reglesEtBlocages: [
      "Le message est obligatoire, même avec une pièce jointe. Il compte 5 000 caractères au plus.",
      "Une seule pièce jointe par réponse, en PDF, JPG ou PNG, de 10 Mo au plus.",
      "Un message envoyé ne peut être ni modifié ni supprimé.",
      "La clôture est définitive. Le salarié n'en reçoit pas de notification : prévenez-le dans votre dernière réponse.",
      "Votre réponse, ou la clôture, marque les notifications du ticket comme lues pour tous les RH concernés.",
    ],
    actionsDisponibles: [
      { libelle: "Envoyer", effet: "Ajoute la réponse à l'échange, notifie le salarié et passe le ticket à « En attente de réponse »." },
      { libelle: "Joindre un fichier", effet: "Choisit le fichier envoyé avec la réponse." },
      { libelle: "Clôturer le ticket", effet: "Demande confirmation, puis déplace le ticket dans « Clôturés »." },
      { libelle: "Consulter / Télécharger", effet: "Affiche la pièce jointe sous le message, ou l'enregistre sur votre poste." },
      { libelle: "Retour aux tickets", effet: "Revient à la liste « En cours ». Une réponse non envoyée est perdue." },
    ],
    questionsFrequentes: [
      { question: "Pourquoi « Envoyer » est-il grisé ?", reponse: "Le message est vide, ou le fichier joint n'est pas accepté (format ou taille)." },
      { question: "Le salarié est-il prévenu de ma réponse ?", reponse: "Oui, par une notification. Il la retrouve dans « Mes échanges > Mes tickets »." },
      { question: "Pourquoi le ticket est-il introuvable ?", reponse: "Vous n'êtes plus référent de ce salarié, ou le ticket n'existe pas." },
    ],
    sourceDonnees: ["Ticket et messages (adp_tickets, adp_tickets_messages)", "Pièces jointes (adp_tickets_pieces)", SOURCE_REFERENTS],
    droitsAcces: [
      { profil: "Service RH", acces: "Lit, répond et clôture pour les salariés dont il est référent." },
      { profil: "RH / Admin", acces: "Lit, répond et clôture pour toute l'entreprise." },
      { profil: "Salarié demandeur", acces: "Suit son ticket dans « Mes échanges > Mes tickets », pas ici." },
    ],
    motsCles: ["répondre", "envoyer", "pièce jointe", "clôturer", "échange", "message", "ticket introuvable"],
    visite: [
      { cible: "communication-ticket-entete", titre: "Le ticket", texte: "Numéro, objet, catégorie, salarié et statut. Le statut change seul, à chaque réponse." },
      { cible: "communication-ticket-echanges", titre: "L'échange", texte: "Les messages se lisent du plus ancien au plus récent, avec leurs pièces jointes." },
      { cible: "communication-ticket-reponse", titre: "Répondre", texte: "Écrivez votre message et joignez un fichier si besoin. « Envoyer » notifie le salarié." },
      { cible: "communication-ticket-cloture", titre: "Clôturer", texte: "À utiliser quand la question est réglée. Une confirmation est demandée, car la clôture est définitive." },
      { cible: "communication-ticket-clos", titre: "Ticket clôturé", texte: "L'historique reste lisible, mais aucune réponse n'est plus possible." },
    ],
  },
  {
    ...ACCES,
    id: "communication-documents-salarie",
    onglet: "Suivi document > Documents d'un salarié",
    chemin: "Communication > Suivi document > Documents d'un salarié",
    ecran: "documents-salarie",
    objectif: "Voir tous les documents d'un salarié, déposés ou demandés, et le relancer.",
    prerequis: [PREREQUIS],
    etapesProcess: [
      {
        titre: "Voir les documents d'un salarié",
        etapes: [
          "Ouvrez « Suivi document ».",
          "Dans « Documents d'un salarié », saisissez un nom, un prénom ou un matricule, puis choisissez le salarié.",
          "Filtrez avec « En attente », « Refusé » ou « Validé ».",
        ],
      },
      {
        titre: "Relancer un salarié pour un document",
        etapes: [
          "Ouvrez les documents du salarié.",
          "Sur un document en attente ou refusé, cliquez sur « Relancer ».",
        ],
      },
      {
        titre: "Indiquer une date d'expiration",
        etapes: [
          "Ouvrez les documents du salarié.",
          "Saisissez la date dans « Expire le », puis quittez le champ : elle est enregistrée.",
        ],
      },
    ],
    reglesEtBlocages: [
      "La recherche porte sur tous les salariés, y compris ceux déjà sortis, et pas seulement sur les vôtres. Elle affiche huit résultats au plus.",
      "« En attente » réunit les demandes sans réponse et les documents à vérifier. Un document se valide ou se refuse dans les listes de « Suivi document ».",
      "Relancer envoie une alerte orange au salarié, qui remplace la précédente si elle n'est pas lue.",
      "Pas de relance pour un document validé, pour un refus déjà remplacé par un envoi plus récent, pour un salarié sorti, ni pour vous-même.",
      "La date d'expiration s'affiche à côté du document, en rouge une fois passée. Le salarié voit alors son document validé comme « Expiré ».",
    ],
    actionsDisponibles: [
      { libelle: "Consulter", effet: "Affiche le fichier du document." },
      { libelle: "Relancer", effet: "Envoie une alerte orange au salarié." },
      { libelle: "Expire le", effet: "Enregistre ou retire la date d'expiration du document." },
      { libelle: "Tous les documents à suivre", effet: "Revient aux demandes et aux justificatifs à traiter." },
    ],
    questionsFrequentes: [
      { question: "Comment retrouver les documents d'un salarié ?", reponse: "Avec la recherche en haut de « Suivi document » : son nom, son prénom ou son matricule." },
    ],
    sourceDonnees: ["Documents et demandes (adp_documents, adp_demandes_documents)", SOURCE_SALARIES],
    droitsAcces: [{ profil: "Service RH et RH / Admin", acces: "Documents de tous les salariés, comme dans « Administration du personnel »." }, AUCUN_ACCES],
    motsCles: ["rechercher un salarié", "documents d'un salarié", "relancer un salarié", "relance", "date d'expiration", "expiré", "en attente", "refusé", "validé"],
    visite: [
      { cible: "communication-documents-statuts", titre: "Les documents par statut", texte: "« En attente », « Refusé » ou « Validé » : choisissez un statut pour ne garder que ces documents." },
      { cible: "communication-documents-liste", titre: "Relancer le salarié", texte: "Consultez chaque document et sa date d'expiration. « Relancer » envoie une alerte orange au salarié." },
    ],
  },
  {
    ...ACCES,
    id: "communication-demandes",
    onglet: "Suivi document > Demandes de documents > À vérifier",
    chemin: "Communication > Suivi document > Demandes de documents > À vérifier",
    ecran: "documents",
    objectif: "Demander un document à un salarié, puis vérifier sa réponse.",
    prerequis: [PREREQUIS, "Pour demander un document : le salarié est encore présent, et le type de document est actif dans « Paramétrage »."],
    etapesProcess: [
      {
        titre: "Demander un document",
        etapes: [
          "Cliquez sur « Demander un document ».",
          "Cherchez le salarié par nom, prénom ou matricule, puis choisissez-le.",
          "Choisissez le type de document. Pour « Autre justificatif », précisez lequel.",
          "Ajoutez vos instructions si besoin, puis cliquez sur « Envoyer la demande ».",
        ],
      },
      {
        titre: "Vérifier une réponse",
        etapes: ["Dans « À vérifier », lisez la réponse du salarié.", "Cliquez sur « Prévisualiser » si un fichier est joint.", "Cliquez sur « Valider », ou sur « Refuser » en indiquant le motif."],
      },
    ],
    reglesEtBlocages: [
      "Salarié et type de document sont obligatoires. Les instructions sont facultatives (1 000 caractères au plus).",
      "Vous ne pouvez pas vous adresser une demande, ni traiter une demande qui vous concerne.",
      "Le salarié répond par un fichier, par écrit, ou les deux.",
      "Le motif est obligatoire pour refuser (1 000 caractères au plus). Le salarié le voit et peut répondre à nouveau.",
      "Une demande envoyée ne peut être ni modifiée ni annulée.",
      "La réponse la plus ancienne est en tête. La liste affiche 10 demandes par page.",
    ],
    actionsDisponibles: [
      { libelle: "Demander un document", effet: "Ouvre le formulaire. À l'envoi, le salarié est notifié et la demande passe dans « En attente du salarié »." },
      { libelle: "Prévisualiser / Télécharger", effet: "Affiche ou enregistre le fichier, et marque la notification comme lue." },
      { libelle: "Marquer lu", effet: "Pour une réponse écrite sans fichier : retire le fond orange, sans traiter la demande." },
      { libelle: "Valider", effet: "Accepte la réponse et notifie le salarié." },
      { libelle: "Refuser", effet: "Ouvre la saisie du motif ; « Confirmer le refus » notifie le salarié." },
      { libelle: "Mes salariés / Tous", effet: "RH / Admin seulement : élargit la liste à toute l'entreprise." },
    ],
    questionsFrequentes: [
      { question: "Pourquoi « Valider » est-il grisé ?", reponse: "La demande vous concerne : un autre gestionnaire doit la traiter." },
      { question: "Où le salarié répond-il ?", reponse: "Dans « Mon dossier > Mes documents »." },
      { question: "Je ne trouve pas un salarié dans la recherche. Pourquoi ?", reponse: "Il a quitté l'entreprise, ou il s'agit de vous. La recherche affiche huit résultats au plus : précisez le nom." },
    ],
    sourceDonnees: [...SOURCES_DEMANDES, "Types de documents : Paramétrage"],
    droitsAcces: DROITS_DEMANDES,
    motsCles: ["demander un document", "à vérifier", "valider", "refuser", "motif", "réponse", "instructions", "marquer lu"],
    visite: [
      { cible: "communication-documents-recherche", titre: "Documents d'un salarié", texte: "Un nom, un prénom ou un matricule ouvre tous les documents d'un salarié, avec leur statut et leur date d'expiration." },
      {
        cible: "communication-demandes-nouvelle",
        titre: "Demander un document",
        texte: "Choisissez un salarié, un type de document et vos instructions. Le salarié est notifié à l'envoi.",
      },
      { cible: "communication-demandes-statuts", titre: "Où en sont vos demandes", texte: "« À vérifier » : le salarié a répondu. Les deux autres listes montrent les demandes sans réponse et celles déjà traitées." },
      { cible: "communication-demandes-perimetre", titre: "Mes salariés ou tous", texte: "« Mes salariés » comprend aussi les demandes que vous avez envoyées. « Tous » élargit à l'entreprise.", roles: ADMIN },
      { cible: "communication-demandes-liste", titre: "Vérifier une réponse", texte: "Lisez la réponse, ouvrez le fichier, puis validez ou refusez. Un refus demande un motif, que le salarié verra." },
    ],
  },
  {
    ...ACCES,
    id: "communication-demandes-attente",
    onglet: "Suivi document > Demandes de documents > En attente du salarié",
    chemin: "Communication > Suivi document > Demandes de documents > En attente du salarié",
    ecran: "documents-attente",
    objectif: "Voir les demandes auxquelles les salariés n'ont pas encore répondu.",
    prerequis: [PREREQUIS, "Avoir envoyé une demande, ou être référent du salarié."],
    etapesProcess: [
      {
        titre: "Relancer un salarié",
        etapes: ["Ouvrez « En attente du salarié ».", "Repérez les demandes les plus anciennes, en tête de liste.", "Écrivez au salarié dans « Mes échanges » : il n'y a pas de bouton de relance."],
      },
    ],
    reglesEtBlocages: [
      "La demande la plus ancienne est en tête. La liste affiche 10 demandes par page.",
      "Aucune relance automatique n'est envoyée.",
      "Rien à valider ici : la demande passe dans « À vérifier » dès que le salarié répond.",
    ],
    actionsDisponibles: [{ libelle: "Mes salariés / Tous", effet: "RH / Admin seulement : élargit la liste à toute l'entreprise." }],
    questionsFrequentes: [{ question: "Puis-je annuler une demande envoyée par erreur ?", reponse: "Non. Prévenez le salarié ; il peut répondre par écrit, et vous validerez sa réponse." }],
    sourceDonnees: SOURCES_DEMANDES,
    droitsAcces: DROITS_DEMANDES,
    motsCles: ["en attente du salarié", "relance", "sans réponse", "annuler une demande"],
    visite: [{ cible: "communication-demandes-liste", titre: "En attente du salarié", texte: "Les demandes sans réponse, les plus anciennes d'abord. Il n'y a pas de relance automatique." }],
  },
  {
    ...ACCES,
    id: "communication-demandes-terminees",
    onglet: "Suivi document > Demandes de documents > Terminées",
    chemin: "Communication > Suivi document > Demandes de documents > Terminées",
    ecran: "documents-terminees",
    objectif: "Retrouver les demandes validées ou refusées.",
    prerequis: [PREREQUIS, "Avoir envoyé une demande, ou être référent du salarié."],
    etapesProcess: [{ titre: "Retrouver une décision", etapes: ["Ouvrez « Terminées ».", "Lisez le statut et sa date.", "Pour un refus, lisez le motif sous la ligne."] }],
    reglesEtBlocages: [
      "La demande traitée en dernier est en tête. La liste affiche 10 demandes par page.",
      "Une demande refusée revient dans « À vérifier » si le salarié répond à nouveau.",
      "Une décision ne se modifie pas depuis cet écran.",
    ],
    actionsDisponibles: [
      { libelle: "Prévisualiser / Télécharger", effet: "Affiche ou enregistre le fichier du salarié." },
      { libelle: "Mes salariés / Tous", effet: "RH / Admin seulement : élargit la liste à toute l'entreprise." },
    ],
    questionsFrequentes: [{ question: "J'ai validé par erreur. Que faire ?", reponse: "La validation ne s'annule pas. Envoyez une nouvelle demande au salarié." }],
    sourceDonnees: SOURCES_DEMANDES,
    droitsAcces: DROITS_DEMANDES,
    motsCles: ["terminées", "validé", "refusé", "motif du refus", "historique"],
    visite: [{ cible: "communication-demandes-liste", titre: "Demandes terminées", texte: "Les réponses validées ou refusées. Après un refus, le salarié peut répondre à nouveau : la demande revient alors dans « À vérifier »." }],
  },
  {
    ...ACCES,
    id: "communication-justificatifs",
    onglet: "Suivi document > Justificatifs déposés spontanément > En attente",
    chemin: "Communication > Suivi document > Justificatifs déposés spontanément > En attente",
    ecran: "documents",
    objectif: "Vérifier les documents que les salariés déposent sans qu'on les leur demande.",
    prerequis: [PREREQUIS, "Être référent du salarié, ou être RH / Admin et choisir « Tous »."],
    etapesProcess: [
      {
        titre: "Vérifier un justificatif",
        etapes: ["Repérez le document dans « En attente ».", "Cliquez sur « Consulter » pour le lire sous la ligne.", "Cliquez sur « Valider », ou sur « Refuser » en indiquant le motif."],
      },
    ],
    reglesEtBlocages: [
      "Le motif est obligatoire pour refuser (1 000 caractères au plus). Le salarié le voit.",
      "Vous ne pouvez pas traiter un document qui vous concerne.",
      "Les fichiers envoyés en réponse à une demande se traitent dans « Demandes de documents », pas ici.",
      "Le dépôt le plus ancien est en tête. La liste affiche 10 documents par page.",
    ],
    actionsDisponibles: [
      { libelle: "Consulter / Télécharger", effet: "Affiche ou enregistre le document, et marque la notification comme lue." },
      { libelle: "Valider", effet: "Accepte le document à la date du jour et notifie le salarié." },
      { libelle: "Refuser", effet: "Ouvre la saisie du motif ; « Confirmer le refus » notifie le salarié." },
      { libelle: "Mes salariés / Tous", effet: "RH / Admin seulement : élargit la liste à toute l'entreprise." },
    ],
    questionsFrequentes: [
      { question: "Consulter un document suffit-il à le traiter ?", reponse: "Non. Il reste « En attente » tant que vous ne l'avez pas validé ou refusé." },
      { question: "Que peut faire le salarié après un refus ?", reponse: "Déposer un nouveau document dans « Mon dossier > Mes documents »." },
      { question: "Un document en attente a disparu. Pourquoi ?", reponse: "Un autre RH l'a traité, ou le salarié l'a supprimé avant sa validation." },
    ],
    sourceDonnees: SOURCES_JUSTIFICATIFS,
    droitsAcces: DROITS_JUSTIFICATIFS,
    motsCles: ["justificatif", "dépôt", "en attente", "pièce d'identité", "RIB", "consulter", "valider", "refuser"],
    visite: [
      { cible: "communication-justificatifs-statuts", titre: "Justificatifs déposés", texte: "Ces documents viennent des salariés, sans demande de votre part. « En attente » réunit ceux à vérifier." },
      { cible: "communication-justificatifs-perimetre", titre: "Mes salariés ou tous", texte: "Ce choix vaut pour toute la page : demandes et justificatifs.", roles: ADMIN },
      { cible: "communication-justificatifs-liste", titre: "Vérifier un justificatif", texte: "Consultez le document, puis validez ou refusez. Le salarié est notifié de votre décision." },
    ],
  },
  {
    ...ACCES,
    id: "communication-justificatifs-termines",
    onglet: "Suivi document > Justificatifs déposés spontanément > Terminé",
    chemin: "Communication > Suivi document > Justificatifs déposés spontanément > Terminé",
    ecran: "documents-traites",
    objectif: "Retrouver les justificatifs validés ou refusés.",
    prerequis: [PREREQUIS, "Être référent du salarié, ou être RH / Admin et choisir « Tous »."],
    etapesProcess: [{ titre: "Retrouver un document traité", etapes: ["Cliquez sur « Terminé ».", "Repérez le salarié, le type de document et la date.", "Cliquez sur « Consulter » ou « Télécharger »."] }],
    reglesEtBlocages: [
      "Le document traité en dernier est en tête. La liste affiche 10 documents par page.",
      "Un document déposé par le service RH depuis le dossier personnel est validé d'office : il apparaît directement ici.",
      "Une décision ne se modifie pas depuis cet écran.",
    ],
    actionsDisponibles: [
      { libelle: "Consulter / Télécharger", effet: "Affiche ou enregistre le document." },
      { libelle: "Mes salariés / Tous", effet: "RH / Admin seulement : élargit la liste à toute l'entreprise." },
    ],
    questionsFrequentes: [{ question: "Où voir tous les documents d'un seul salarié ?", reponse: "Dans « Suivi document » : cherchez le salarié en haut de l'écran." }],
    sourceDonnees: SOURCES_JUSTIFICATIFS,
    droitsAcces: DROITS_JUSTIFICATIFS,
    motsCles: ["terminé", "document validé", "document refusé", "historique", "télécharger"],
    visite: [{ cible: "communication-justificatifs-liste", titre: "Justificatifs traités", texte: "Les documents validés ou refusés, avec leur date et le motif d'un refus. Ils restent consultables." }],
  },
];

/** `page` : écran qui porte le bloc ; null : bloc présent sur tous les écrans du module. */
export type EtapeParcours = { cible: string; titre: string; texte: string; page: EcranCommunication | null; adresse: string | null };

/** Fiches ouvertes au compte connecté : mêmes règles que le menu (profil, ou service RH). */
export const fichesPour = (role: RoleFiche, service: string): FicheUtilisation[] =>
  FICHES_COMMUNICATION.filter((f) => f.rolesAutorises.includes(role) || f.services.includes(service));

/**
 * Étapes de la visite pour le compte connecté, depuis l'écran `page`. Depuis un écran que la visite ne rouvrirait pas (détail d'un
 * ticket), elle ne présente que celui-ci ; ailleurs, elle parcourt tous les écrans qu'elle peut ouvrir.
 */
export function construireVisite(role: RoleFiche, service: string, page: EcranCommunication): EtapeParcours[] {
  const surPlace = ADRESSES[page] === null;
  return fichesPour(role, service).flatMap((f) => {
    const adresse = f.ecran && ADRESSES[f.ecran];
    if (f.ecran !== null && (surPlace ? f.ecran !== page : adresse === null)) return [];
    return f.visite.filter((e) => !e.roles || e.roles.includes(role)).map((e) => ({ cible: e.cible, titre: e.titre, texte: e.texte, page: f.ecran, adresse }));
  });
}
