/*
 * Fiches d'utilisation du Recrutement : source unique de la « Visite guidée » (champ `visite`) et de la base de connaissances du futur
 * assistant. Texte seul, sans import ni donnée personnelle : lisible par un script comme par le navigateur.
 * Miroir lisible : docs/FICHES_UTILISATION_RECRUTEMENT.md.
 */

export type RoleFiche = "COLLABORATEUR" | "MANAGER" | "RH_ADMIN";
export const LIBELLES_ROLE: Record<RoleFiche, string> = { COLLABORATEUR: "Collaborateur", MANAGER: "Manager", RH_ADMIN: "RH / Admin" };

/**
 * Droits réels du module, recalculés par le serveur (`lireAcces`) : ils ne dépendent pas du seul profil. `equipe` : équipe recrutement
 * (le profil RH / Admin seul ne suffit pas) ; `managerSeul` : manager hors de cette équipe, qui garde l'écran des managers.
 */
export type DroitFiche = "equipe" | "manager" | "managerSeul" | "managerPoste";
export const LIBELLES_DROIT: Record<DroitFiche, string> = {
  equipe: "équipe recrutement (responsable ou chargé de recrutement)",
  manager: "profil Manager ou au moins un collaborateur rattaché",
  managerSeul: "manager qui n'appartient pas à l'équipe recrutement",
  managerPoste: "manager désigné sur au moins une offre",
};

/** `cible` : attribut `data-tour` du bloc montré. `droits` : l'un d'eux suffit ; absent : même accès que la fiche. */
export type EtapeVisite = { cible: string; titre: string; texte: string; droits?: DroitFiche[] };

export type FicheUtilisation = {
  /** Identifiant stable, aussi utilisé comme nom d'écran par la visite. */
  id: string;
  module: "Recrutement";
  /** Libellé exact dans l'interface ; null : fiche générale du module. */
  onglet: string | null;
  chemin: string;
  /**
   * Adresse que la visite peut ouvrir ; null : écran jamais ouvert par la visite. C'est le cas des fiches dont l'affichage est tracé
   * (cooptation, demande côté équipe, candidature) et des écrans propres à un élément.
   */
  adresse: string | null;
  /** Profils qui peuvent y accéder. Quand `droits` est renseigné, il décide seul (l'un d'eux suffit), quel que soit le profil. */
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
};

const TOUS: RoleFiche[] = ["COLLABORATEUR", "MANAGER", "RH_ADMIN"];

export const FICHES_RECRUTEMENT: FicheUtilisation[] = [
  {
    id: "recrutement",
    module: "Recrutement",
    onglet: null,
    chemin: "Menu latéral > Recrutement",
    adresse: null,
    rolesAutorises: TOUS,
    objectif: "Recruter du besoin à l'embauche : demandes des managers, offres, candidatures et cooptation par les salariés.",
    prerequis: [
      "Être connecté : la cooptation est ouverte à tous les salariés.",
      "Pour piloter les recrutements : appartenir à l'équipe recrutement. Le profil RH / Admin seul ne suffit pas.",
    ],
    etapesProcess: [
      {
        titre: "Suivre un recrutement du besoin à l'embauche",
        etapes: [
          "Le manager crée une demande et l'envoie à l'équipe recrutement.",
          "L'équipe recrutement valide la demande, la refuse ou demande un complément.",
          "Une demande validée devient une offre, publiée puis éventuellement ouverte à la cooptation.",
          "Les candidatures avancent étape par étape, jusqu'au recrutement finalisé ou au refus.",
        ],
      },
    ],
    reglesEtBlocages: [
      "Les onglets affichés dépendent de vos droits réels, relus à chaque page.",
      "L'équipe recrutement a deux espaces, « Cooptation » et « Pilotage recrutement » ; les autres profils ont un seul rang d'onglets.",
      "Une adresse de pilotage ouverte sans en avoir le droit ramène à l'accueil du module.",
      "Selon le paramétrage, un chargé de recrutement peut être limité à son portefeuille d'offres.",
      "Aucune décision n'est prise par un traitement automatisé : une personne la valide toujours (RGPD, art. 22).",
    ],
    actionsDisponibles: [
      { libelle: "Rechercher", effet: "Cherche une demande, une offre ou une candidature dans votre périmètre. Managers et équipe recrutement." },
      { libelle: "Visite guidée", effet: "Présente les écrans ouverts à votre compte, sans rien enregistrer." },
    ],
    questionsFrequentes: [
      { question: "Je suis RH / Admin et je ne vois pas le pilotage. Pourquoi ?", reponse: "Il est réservé aux salariés inscrits dans l'équipe recrutement, quel que soit leur profil." },
      { question: "Où arrivent les réponses de l'équipe recrutement ?", reponse: "Dans « Mes échanges », et dans les notifications de la barre du haut." },
    ],
    sourceDonnees: [
      "Équipe recrutement et paramètres (recrutement_equipe, recrutement_parametres)",
      "Salariés, services et managers (collaborateurs)",
    ],
    droitsAcces: [
      { profil: "Collaborateur", acces: "Offres à coopter et ses propres cooptations." },
      { profil: "Manager", acces: "En plus : demandes et recrutements de son périmètre hiérarchique, direct et indirect." },
      { profil: "Manager d'un poste à pourvoir", acces: "En plus : cooptations reçues sur ses postes." },
      { profil: "Équipe recrutement", acces: "Cooptations reçues, demandes, offres, candidatures et indicateurs." },
    ],
    motsCles: ["recrutement", "cooptation", "offre", "candidature", "embauche", "équipe recrutement"],
    visite: [
      { cible: "recrutement-espaces", titre: "Deux espaces", texte: "« Cooptation » réunit les recommandations des salariés. « Pilotage recrutement » réunit les demandes, les offres et les candidatures.", droits: ["equipe"] },
      { cible: "recrutement-onglets", titre: "Les onglets du Recrutement", texte: "Seuls les onglets ouverts par vos droits sont affichés." },
    ],
  },
  {
    id: "recrutement-accueil-manager",
    module: "Recrutement",
    onglet: "Accueil",
    chemin: "Recrutement > Accueil",
    adresse: "/recrutement?onglet=accueil",
    rolesAutorises: TOUS,
    droits: ["managerSeul"],
    objectif: "Voir en un coup d'œil ce qui attend votre action et où en sont vos recrutements.",
    prerequis: ["Avoir le profil Manager ou au moins un collaborateur rattaché."],
    etapesProcess: [
      { titre: "Traiter ce qui vous attend", etapes: ["Lisez « Ce qui attend votre action ».", "Cliquez sur la ligne : la demande ou le poste s'ouvre.", "Répondez, complétez ou terminez votre brouillon."] },
    ],
    reglesEtBlocages: [
      "Une demande refusée ou à compléter attend la réponse de son auteur seul.",
      "Les six premiers recrutements en cours sont affichés ; les autres sont dans « Mon équipe ».",
    ],
    actionsDisponibles: [
      { libelle: "Créer une demande de recrutement", effet: "Ouvre le formulaire d'une nouvelle demande. Bouton présent sur tous vos onglets." },
      { libelle: "Tout le suivi de mon équipe", effet: "Ouvre l'onglet « Mon équipe »." },
    ],
    questionsFrequentes: [
      { question: "Pourquoi une ligne est-elle encadrée en orange ?", reponse: "Une action est attendue de votre part sur cette demande ou ce poste." },
    ],
    sourceDonnees: ["Demandes (recrutement_demandes)", "Offres et candidatures (recrutement_offres, recrutement_candidatures)"],
    droitsAcces: [{ profil: "Manager", acces: "Son périmètre hiérarchique, direct et indirect." }],
    motsCles: ["accueil", "action attendue", "brouillon", "recrutements en cours", "manager"],
    visite: [
      { cible: "recrutement-recherche", titre: "Rechercher", texte: "Retrouvez une demande, une offre ou une candidature de votre périmètre, à partir de deux caractères." },
      { cible: "recrutement-creer-demande", titre: "Créer une demande", texte: "Tout recrutement commence ici. Vous pourrez enregistrer un brouillon et le terminer plus tard." },
      { cible: "recrutement-accueil-actions", titre: "Ce qui attend votre action", texte: "Demandes à compléter, refus auxquels répondre, avis à donner et brouillons à envoyer." },
      { cible: "recrutement-accueil-indicateurs", titre: "Vos recrutements en chiffres", texte: "Recrutements en cours, demandes en traitement par l'équipe recrutement, candidatures et actions attendues." },
      { cible: "recrutement-accueil-encours", titre: "Mes recrutements en cours", texte: "Chaque carte donne l'étape, le chargé de recrutement et la prochaine action." },
    ],
  },
  {
    id: "recrutement-vue-ensemble",
    module: "Recrutement",
    onglet: "Pilotage recrutement > Vue d'ensemble",
    chemin: "Recrutement > Pilotage recrutement > Vue d'ensemble",
    adresse: "/recrutement?vue=production",
    rolesAutorises: TOUS,
    droits: ["equipe"],
    objectif: "Repérer les urgences et les retards, puis lancer les actions courantes.",
    prerequis: ["Appartenir à l'équipe recrutement."],
    etapesProcess: [
      { titre: "Commencer sa journée", etapes: ["Lisez les compteurs, puis cliquez sur celui qui vous intéresse.", "Ouvrez les demandes qui attendent une action.", "Traitez les processus bloqués ou en retard."] },
    ],
    reglesEtBlocages: [
      "Par défaut, une demande est en retard après 5 jours sans traitement, un processus ou une candidature après 10 jours. Ces seuils sont paramétrables.",
      "Chaque liste affiche au plus huit lignes ; le reste se trouve dans l'onglet concerné.",
    ],
    actionsDisponibles: [
      { libelle: "Créer une demande", effet: "Ouvre le formulaire d'une demande de recrutement." },
      { libelle: "Créer une offre", effet: "Ouvre la création d'une offre, depuis une demande validée ou par exception." },
      { libelle: "Saisir une candidature", effet: "Ouvre la saisie d'une candidature reçue hors de l'outil." },
    ],
    questionsFrequentes: [
      { question: "Que veut dire « Offres à créer » ?", reponse: "Des demandes ont été validées, mais aucune offre n'en a encore été tirée." },
    ],
    sourceDonnees: ["Demandes, offres et candidatures (recrutement_demandes, recrutement_offres, recrutement_candidatures)", "Cooptations (recrutement_cooptations)"],
    droitsAcces: [
      { profil: "Responsable", acces: "Tous les recrutements." },
      { profil: "Chargé de recrutement", acces: "Tous les recrutements, ou son seul portefeuille selon le paramétrage." },
    ],
    motsCles: ["vue d'ensemble", "urgence", "retard", "bloqué", "indicateurs", "pilotage"],
    visite: [
      { cible: "recrutement-recherche", titre: "Rechercher", texte: "Retrouvez une demande, une offre ou une candidature, à partir de deux caractères." },
      { cible: "recrutement-ensemble-actions", titre: "Actions rapides", texte: "Créez une demande ou une offre, ou saisissez une candidature reçue par un autre canal." },
      { cible: "recrutement-ensemble-compteurs", titre: "Ce qui reste à traiter", texte: "Chaque compteur ouvre la liste correspondante, déjà filtrée." },
      { cible: "recrutement-ensemble-urgences", titre: "Demandes en attente et retards", texte: "À gauche, les demandes qui attendent une action. À droite, les processus restés trop longtemps sans suite." },
    ],
  },
  {
    id: "recrutement-demandes",
    module: "Recrutement",
    onglet: "Pilotage recrutement > Demandes",
    chemin: "Recrutement > Pilotage recrutement > Demandes > Demandes des managers",
    adresse: "/recrutement?vue=production&onglet=demandes",
    rolesAutorises: TOUS,
    droits: ["equipe"],
    objectif: "Suivre et traiter les demandes de recrutement envoyées par les managers.",
    prerequis: ["Appartenir à l'équipe recrutement."],
    etapesProcess: [
      { titre: "Trouver une demande", etapes: ["Choisissez un service, un manager, un statut, une priorité ou des dates.", "Cliquez sur « Filtrer ».", "Cliquez sur l'intitulé du poste."] },
    ],
    reglesEtBlocages: [
      "Statuts : Brouillon, Soumise, En cours d'analyse RH, En attente de validation, Validée, Refusée, En attente de complément.",
      "Un brouillon n'apparaît jamais ici : seul son auteur le voit.",
      "Les demandes à traiter sont affichées en premier.",
    ],
    actionsDisponibles: [
      { libelle: "Bloqués ou en retard seulement", effet: "Ne garde que les lignes au-delà du seuil de retard." },
      { libelle: "Exporter (Excel / CSV)", effet: "Télécharge les demandes filtrées par les champs de l'écran. L'export est tracé." },
      { libelle: "Créer une demande", effet: "Ouvre le formulaire d'une demande de recrutement." },
    ],
    questionsFrequentes: [
      { question: "Où modifier le délai de retard ?", reponse: "Dans les paramètres du recrutement ; les seuils appliqués sont rappelés au-dessus des filtres." },
    ],
    sourceDonnees: ["Demandes (recrutement_demandes)", "Salariés et services (collaborateurs)"],
    droitsAcces: [{ profil: "Équipe recrutement", acces: "Toutes les demandes envoyées, ou celles du portefeuille selon le paramétrage." }],
    motsCles: ["demande", "besoin", "statut", "priorité", "retard", "export"],
    visite: [
      { cible: "recrutement-demandes-vues", titre: "Demandes ou processus", texte: "Passez des demandes des managers aux processus en cours, ou ne gardez que les retards." },
      { cible: "recrutement-demandes-filtres", titre: "Filtrer et exporter", texte: "Service, manager, statut, priorité et dates se combinent. Chaque export est tracé." },
      { cible: "recrutement-demandes-liste", titre: "Les demandes", texte: "Cliquez sur un poste pour lire la demande et la traiter. L'ouverture de la fiche est tracée : la visite ne l'ouvre pas." },
    ],
  },
  {
    id: "recrutement-processus",
    module: "Recrutement",
    onglet: "Pilotage recrutement > Demandes > Processus en cours",
    chemin: "Recrutement > Pilotage recrutement > Demandes > Processus en cours",
    adresse: "/recrutement?vue=production&onglet=demandes&affichage=processus",
    rolesAutorises: TOUS,
    droits: ["equipe"],
    objectif: "Suivre chaque recrutement en cours, de la demande validée à l'embauche.",
    prerequis: ["Appartenir à l'équipe recrutement."],
    etapesProcess: [
      { titre: "Débloquer un recrutement", etapes: ["Activez « Bloqués ou en retard seulement ».", "Lisez la colonne « Prochaine action ».", "Ouvrez l'offre ou ses candidatures depuis la ligne."] },
    ],
    reglesEtBlocages: ["Un processus sans offre renvoie vers sa demande.", "Un processus sans action depuis le délai paramétré (10 jours par défaut) est signalé."],
    actionsDisponibles: [
      { libelle: "Nombre de candidatures", effet: "Ouvre les candidatures de l'offre." },
      { libelle: "Exporter (Excel / CSV)", effet: "Télécharge les processus. L'export est tracé." },
    ],
    questionsFrequentes: [
      { question: "Pourquoi une ligne n'a-t-elle pas d'offre ?", reponse: "La demande est validée, mais l'offre reste à créer dans l'onglet « Offres »." },
    ],
    sourceDonnees: ["Demandes, offres et candidatures (recrutement_demandes, recrutement_offres, recrutement_candidatures)"],
    droitsAcces: [{ profil: "Équipe recrutement", acces: "Tous les processus, ou ceux du portefeuille selon le paramétrage." }],
    motsCles: ["processus", "étape", "prochaine action", "bloqué", "ancienneté"],
    visite: [
      { cible: "recrutement-processus-liste", titre: "Les processus en cours", texte: "Une ligne par recrutement : étape, candidatures, urgence, ancienneté et prochaine action." },
    ],
  },
  {
    id: "recrutement-demande-fiche",
    module: "Recrutement",
    onglet: "Pilotage recrutement > Demandes > fiche d'une demande",
    chemin: "Recrutement > Pilotage recrutement > Demandes > intitulé du poste",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["equipe"],
    objectif: "Étudier une demande, l'affecter et décider de sa suite.",
    prerequis: ["Appartenir à l'équipe recrutement.", "La demande doit avoir été envoyée par son auteur."],
    etapesProcess: [
      {
        titre: "Traiter une demande",
        etapes: ["Lisez le besoin et sa justification.", "Dans « Traitement », prenez la demande en charge ou affectez un chargé de recrutement.", "Validez, refusez ou demandez un complément, avec un commentaire si besoin."],
      },
      { titre: "Passer à l'offre", etapes: ["Une fois la demande validée, cliquez sur « Créer l'offre préremplie depuis cette demande »."] },
    ],
    reglesEtBlocages: [
      "Un refus exige un motif, visible du manager. Une demande de complément exige un commentaire.",
      "Nul ne décide de sa propre demande.",
      "Selon le circuit paramétré, un chargé propose la validation et le responsable décide.",
      "L'ouverture de cette fiche est tracée.",
    ],
    actionsDisponibles: [
      { libelle: "Traitement", effet: "Enregistre la prise en charge, l'affectation ou la décision, et prévient le manager." },
      { libelle: "Pièces jointes", effet: "Ajoute ou télécharge un document. Chaque téléchargement est tracé." },
    ],
    questionsFrequentes: [
      { question: "Pourquoi ne puis-je pas valider ma demande ?", reponse: "Un autre membre de l'équipe recrutement doit la décider." },
    ],
    sourceDonnees: ["Demande et historique (recrutement_demandes, recrutement_historique)", "Pièces jointes (recrutement_pieces_jointes)"],
    droitsAcces: [{ profil: "Équipe recrutement", acces: "Lecture et traitement, dans la limite du portefeuille." }],
    motsCles: ["valider", "refuser", "complément", "affecter", "chargé de recrutement"],
    visite: [
      { cible: "recrutement-demande-detail", titre: "Le besoin du manager", texte: "Poste, équipe, contrat, missions, compétences et justification, avec les derniers commentaires échangés." },
      { cible: "recrutement-demande-traitement", titre: "Traiter la demande", texte: "Affectez un chargé, validez, refusez ou demandez un complément. Un refus ou un complément s'explique toujours." },
      { cible: "recrutement-demande-historique", titre: "L'historique", texte: "Chaque action est datée et signée." },
    ],
  },
  {
    id: "recrutement-besoin",
    module: "Recrutement",
    onglet: "Besoin",
    chemin: "Recrutement > Besoin ; pour l'équipe recrutement : retour « Mes demandes » du formulaire de demande",
    adresse: "/recrutement?onglet=besoin",
    rolesAutorises: TOUS,
    droits: ["manager", "equipe"],
    objectif: "Suivre ses demandes de recrutement et reprendre celles qui attendent une réponse.",
    prerequis: ["Être manager ou membre de l'équipe recrutement."],
    etapesProcess: [
      { titre: "Suivre une demande", etapes: ["Repérez le statut sur la ligne.", "Cliquez sur la demande pour lire la décision et l'historique."] },
      { titre: "Répondre à un refus ou à un complément", etapes: ["Ouvrez la demande encadrée en orange.", "Cliquez sur « Répondre et renvoyer ».", "Corrigez la demande, écrivez votre réponse, puis envoyez."] },
    ],
    reglesEtBlocages: ["Vous voyez les demandes de votre périmètre hiérarchique.", "Un brouillon n'est visible que de son auteur.", "Seul l'auteur peut répondre et renvoyer."],
    actionsDisponibles: [{ libelle: "Créer une demande de recrutement", effet: "Ouvre le formulaire d'une nouvelle demande." }],
    questionsFrequentes: [
      { question: "Ma demande est validée. Que se passe-t-il ?", reponse: "L'équipe recrutement crée l'offre. Vous suivez la suite dans « Mon équipe »." },
    ],
    sourceDonnees: ["Demandes (recrutement_demandes)"],
    droitsAcces: [
      { profil: "Manager", acces: "Demandes de son périmètre ; modification de ses propres demandes." },
      { profil: "Équipe recrutement", acces: "Ses propres demandes et celles de son périmètre hiérarchique." },
    ],
    motsCles: ["besoin", "mes demandes", "statut", "complément", "refus", "brouillon"],
    visite: [
      { cible: "recrutement-besoin-creer", titre: "Exprimer un besoin", texte: "Ce bouton ouvre le formulaire. Rien n'est enregistré tant que vous ne l'avez pas demandé." },
      { cible: "recrutement-besoin-liste", titre: "Mes demandes", texte: "Statut et priorité de chaque demande. Un cadre orange signale que votre réponse est attendue." },
    ],
  },
  {
    id: "recrutement-besoin-saisie",
    module: "Recrutement",
    onglet: "Besoin > Créer une demande de recrutement",
    chemin: "Recrutement > bouton « Créer une demande de recrutement »",
    adresse: "/recrutement?onglet=besoin&nouvelle=1",
    rolesAutorises: TOUS,
    droits: ["manager", "equipe"],
    objectif: "Décrire le poste à pourvoir et transmettre la demande à l'équipe recrutement.",
    prerequis: ["Être manager ou membre de l'équipe recrutement.", "Connaître le contrat, la date de prise de poste, les missions et les compétences attendues."],
    etapesProcess: [
      { titre: "Envoyer une demande", etapes: ["Décrivez le poste : équipe, lieu, contrat, nombre de postes et date.", "Précisez les missions, les compétences et l'expérience.", "Indiquez la priorité et la justification.", "Cliquez sur « Envoyer aux RH »."] },
      { titre: "Garder un brouillon", etapes: ["Saisissez au moins l'intitulé.", "Cliquez sur « Enregistrer le brouillon »."] },
    ],
    reglesEtBlocages: [
      "Les champs marqués d'un astérisque sont obligatoires à l'envoi. Un brouillon ne demande que l'intitulé (3 caractères au moins).",
      "De 1 à 50 postes, et une date de prise de poste qui n'est pas passée.",
      "De 1 à 15 compétences, choisies dans le référentiel.",
      "Le service découle de l'équipe choisie et ne se modifie pas.",
      "Le motif « Autre » demande une précision.",
      "Pièces jointes : PDF, DOCX, XLSX, PNG ou JPG, 900 Ko par envoi et 10 au maximum par défaut.",
    ],
    actionsDisponibles: [
      { libelle: "Envoyer aux RH", effet: "Contrôle la demande, la transmet et prévient l'équipe recrutement." },
      { libelle: "Enregistrer le brouillon", effet: "Garde la saisie, visible de vous seul." },
      { libelle: "Supprimer le brouillon", effet: "Efface le brouillon définitivement, après confirmation." },
    ],
    questionsFrequentes: [
      { question: "Puis-je choisir une autre équipe que la mienne ?", reponse: "Oui, celle d'un manager de votre périmètre. L'équipe recrutement peut choisir toutes les équipes." },
    ],
    sourceDonnees: ["Demandes et pièces jointes (recrutement_demandes, recrutement_pieces_jointes)", "Équipes et services (collaborateurs)"],
    droitsAcces: [
      { profil: "Manager", acces: "Demandes pour les équipes de son périmètre." },
      { profil: "Équipe recrutement", acces: "Demandes pour toutes les équipes." },
    ],
    motsCles: ["formulaire", "demande", "brouillon", "missions", "compétences", "justification", "pièce jointe"],
    visite: [
      { cible: "recrutement-saisie-poste", titre: "Le poste", texte: "Équipe, lieu, contrat, nombre de postes et date. Le service se déduit de l'équipe choisie." },
      { cible: "recrutement-saisie-besoin", titre: "Le besoin", texte: "Motif du recrutement, priorité, expérience attendue et justification." },
      { cible: "recrutement-saisie-profil", titre: "Missions et profil", texte: "Décrivez les missions, puis choisissez de 1 à 15 compétences dans le référentiel." },
      { cible: "recrutement-saisie-envoi", titre: "Envoyer ou garder un brouillon", texte: "Un brouillon peut rester incomplet. L'envoi contrôle tous les champs obligatoires. La visite ne clique sur aucun des deux." },
    ],
  },
  {
    id: "recrutement-besoin-demande",
    module: "Recrutement",
    onglet: "Besoin > une demande",
    chemin: "Recrutement > Besoin > ligne d'une demande",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["manager", "equipe"],
    objectif: "Lire une demande et sa décision, reprendre un brouillon ou répondre à l'équipe recrutement.",
    prerequis: ["La demande doit être dans votre périmètre."],
    etapesProcess: [{ titre: "Renvoyer une demande", etapes: ["Lisez le commentaire de l'équipe recrutement.", "Cliquez sur « Répondre et renvoyer ».", "Écrivez votre réponse, obligatoire, puis envoyez."] }],
    reglesEtBlocages: ["Un brouillon s'ouvre directement en modification.", "Une demande envoyée n'est plus modifiable, sauf si elle est refusée ou à compléter.", "Une demande hors de votre périmètre s'affiche comme introuvable."],
    actionsDisponibles: [
      { libelle: "Répondre et renvoyer", effet: "Rouvre le formulaire, avec une réponse obligatoire." },
      { libelle: "Voir les candidatures", effet: "Ouvre le poste dans « Mon équipe », une fois l'offre créée." },
    ],
    questionsFrequentes: [{ question: "Où lire le motif d'un refus ?", reponse: "En haut de la demande, sous « Motif du refus »." }],
    sourceDonnees: ["Demande et historique (recrutement_demandes, recrutement_historique)"],
    droitsAcces: [{ profil: "Manager", acces: "Lecture sur son périmètre ; réponse pour ses propres demandes." }],
    motsCles: ["demande", "répondre", "renvoyer", "motif du refus", "historique"],
    visite: [
      { cible: "recrutement-saisie-poste", titre: "Le poste", texte: "Votre demande est ouverte en modification : équipe, lieu, contrat et date." },
      { cible: "recrutement-saisie-besoin", titre: "Le besoin", texte: "Motif du recrutement, priorité, expérience attendue et justification." },
      { cible: "recrutement-saisie-profil", titre: "Missions et profil", texte: "Complétez les missions et les compétences attendues." },
      { cible: "recrutement-saisie-envoi", titre: "Envoyer la demande", texte: "Vos changements ne sont gardés qu'après un envoi ou un enregistrement." },
      { cible: "recrutement-demande-detail", titre: "La demande", texte: "Poste, équipe, missions et compétences, avec les commentaires de l'équipe recrutement." },
      { cible: "recrutement-demande-repondre", titre: "Votre réponse est attendue", texte: "Complétez la demande, puis renvoyez-la avec une réponse." },
      { cible: "recrutement-demande-historique", titre: "L'historique", texte: "Chaque action est datée et signée." },
    ],
  },
  {
    id: "recrutement-offres",
    module: "Recrutement",
    onglet: "Pilotage recrutement > Offres",
    chemin: "Recrutement > Pilotage recrutement > Offres",
    adresse: "/recrutement?vue=production&onglet=offres",
    rolesAutorises: TOUS,
    droits: ["equipe"],
    objectif: "Suivre les offres, leur statut et leur ouverture à la cooptation.",
    prerequis: ["Appartenir à l'équipe recrutement."],
    etapesProcess: [{ titre: "Ouvrir une offre", etapes: ["Filtrez par statut si besoin.", "Cliquez sur l'offre : son détail s'affiche à droite, ou dessous sur téléphone."] }],
    reglesEtBlocages: ["Cycle d'une offre : Brouillon, Publiée, Suspendue, Clôturée.", "Seule une offre publiée peut être ouverte à la cooptation.", "Une offre clôturée ne se modifie plus."],
    actionsDisponibles: [
      { libelle: "Créer une offre", effet: "Ouvre la création d'une offre." },
      { libelle: "Créer depuis une demande", effet: "Apparaît quand des demandes validées attendent leur offre." },
    ],
    questionsFrequentes: [{ question: "Que signifie « Exception sans demande » ?", reponse: "L'offre a été créée sans demande validée, avec un motif écrit et tracé." }],
    sourceDonnees: ["Offres (recrutement_offres)", "Demandes validées (recrutement_demandes)"],
    droitsAcces: [{ profil: "Équipe recrutement", acces: "Toutes les offres, ou celles du portefeuille selon le paramétrage." }],
    motsCles: ["offre", "brouillon", "publiée", "suspendue", "clôturée", "cooptation"],
    visite: [
      { cible: "recrutement-offres-creer", titre: "Créer une offre", texte: "Partez d'une demande validée : ses informations sont reprises. Une création sans demande doit être motivée." },
      { cible: "recrutement-offres-statuts", titre: "Filtrer par statut", texte: "Brouillon, Publiée, Suspendue ou Clôturée." },
      { cible: "recrutement-offres-liste", titre: "Les offres", texte: "Candidatures reçues, chargé de recrutement et ouverture à la cooptation. Cliquez pour gérer l'offre." },
    ],
  },
  {
    id: "recrutement-offre-creation",
    module: "Recrutement",
    onglet: "Pilotage recrutement > Offres > Créer une offre",
    chemin: "Recrutement > Pilotage recrutement > Offres > Créer une offre",
    adresse: "/recrutement?vue=production&onglet=offres&nouvelle=1",
    rolesAutorises: TOUS,
    droits: ["equipe"],
    objectif: "Créer une offre à partir d'une demande validée, ou par exception motivée.",
    prerequis: ["Une demande validée sans offre, ou un motif d'exception."],
    etapesProcess: [{ titre: "Créer l'offre", etapes: ["Choisissez « Demande validée » ou « Exception sans demande ».", "Sélectionnez la demande, ou renseignez le poste et le motif.", "Validez : l'offre est créée en brouillon."] }],
    reglesEtBlocages: ["Une exception sans demande est motivée et tracée.", "L'offre créée reste en brouillon jusqu'à sa publication."],
    actionsDisponibles: [{ libelle: "Créer l'offre", effet: "Crée l'offre en brouillon, préremplie depuis la demande choisie." }],
    questionsFrequentes: [{ question: "Ma demande n'est pas dans la liste. Pourquoi ?", reponse: "Elle n'est pas encore validée, ou elle a déjà une offre." }],
    sourceDonnees: ["Demandes validées (recrutement_demandes)", "Offres (recrutement_offres)"],
    droitsAcces: [{ profil: "Équipe recrutement", acces: "Création d'offres." }],
    motsCles: ["créer une offre", "demande validée", "exception"],
    visite: [
      { cible: "recrutement-offre-creation", titre: "Le point de départ de l'offre", texte: "Une demande validée préremplit l'offre. Une exception demande un motif. L'offre naît en brouillon : rien n'est publié." },
    ],
  },
  {
    id: "recrutement-offre-gestion",
    module: "Recrutement",
    onglet: "Pilotage recrutement > Offres > une offre",
    chemin: "Recrutement > Pilotage recrutement > Offres > intitulé de l'offre",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["equipe"],
    objectif: "Rédiger, publier, ouvrir à la cooptation puis clôturer une offre.",
    prerequis: ["Appartenir à l'équipe recrutement."],
    etapesProcess: [
      { titre: "Publier une offre", etapes: ["Complétez « Fiche de l'offre et diffusion », missions comprises.", "Dans « Cycle de vie », publiez l'offre."] },
      { titre: "Ouvrir à la cooptation", etapes: ["Publiez d'abord l'offre.", "Dans « Cooptation (Lot 1) et responsables », ouvrez-la et fixez des dates si besoin.", "Désignez le chargé de recrutement et le manager du poste."] },
    ],
    reglesEtBlocages: [
      "La publication exige des missions, et une demande validée ou une exception motivée.",
      "Suspendre ou clôturer exige une raison et retire l'offre de la cooptation.",
      "La diffusion externe est une simple intention : aucun site d'emploi n'est connecté.",
      "Une offre clôturée n'est plus modifiable.",
    ],
    actionsDisponibles: [
      { libelle: "Cycle de vie", effet: "Publie, suspend, reprend ou clôture l'offre." },
      { libelle: "Voir dans l'espace salariés", effet: "Affiche l'offre telle que les salariés la voient." },
    ],
    questionsFrequentes: [{ question: "L'offre est publiée, mais les salariés ne la voient pas. Pourquoi ?", reponse: "Elle doit aussi être ouverte à la cooptation, et la date du jour comprise dans la période choisie." }],
    sourceDonnees: ["Offre et historique (recrutement_offres, recrutement_historique)", "Pièces jointes (recrutement_pieces_jointes)"],
    droitsAcces: [{ profil: "Équipe recrutement", acces: "Lecture et modification, dans la limite du portefeuille." }],
    motsCles: ["publier", "suspendre", "clôturer", "ouvrir à la cooptation", "prime", "diffusion"],
    visite: [
      { cible: "recrutement-offre-resume", titre: "L'offre en bref", texte: "Statut et responsables, avec les liens vers la demande, les candidatures et les cooptations." },
      { cible: "recrutement-offre-cycle", titre: "Le cycle de vie", texte: "Publiez, suspendez ou clôturez. Suspendre ou clôturer demande une raison et ferme la cooptation." },
      { cible: "recrutement-offre-cooptation", titre: "Cooptation et responsables", texte: "Une offre publiée peut s'ouvrir à la cooptation, avec des dates facultatives." },
      { cible: "recrutement-offre-fiche", titre: "La fiche de l'offre", texte: "Intitulé, missions, compétences et diffusion. Vos changements ne sont gardés qu'après enregistrement." },
    ],
  },
  {
    id: "recrutement-candidatures",
    module: "Recrutement",
    onglet: "Pilotage recrutement > Candidatures",
    chemin: "Recrutement > Pilotage recrutement > Candidatures",
    adresse: "/recrutement?vue=production&onglet=candidatures",
    rolesAutorises: TOUS,
    droits: ["equipe"],
    objectif: "Suivre toutes les candidatures, étape par étape.",
    prerequis: ["Appartenir à l'équipe recrutement."],
    etapesProcess: [{ titre: "Retrouver un candidat", etapes: ["Filtrez par offre, étape, origine, repérage ou nom.", "Cliquez sur « Filtrer ».", "Ouvrez la fiche du candidat."] }],
    reglesEtBlocages: [
      "Étapes : Candidature reçue, Présélection RH, Entretien RH, Entretien manager, Entretien complémentaire, Décision finale, Proposition d'embauche, Recrutement finalisé, Candidature refusée.",
      "Un recrutement finalisé apparaît dans le module « Parcours », où le service RH crée la fiche salarié.",
      "Sans filtre d'étape, seules les candidatures en cours sont affichées.",
      "Un doublon possible est signalé, sans bloquer la candidature.",
      "Les données sont anonymisées après 24 mois sans contact, par défaut.",
    ],
    actionsDisponibles: [
      { libelle: "Saisir une candidature", effet: "Ouvre la saisie au-dessus de la liste." },
      { libelle: "Colonnes du parcours / Liste", effet: "Change la présentation, sans changer les filtres." },
      { libelle: "Exporter (Excel / CSV)", effet: "Télécharge les candidatures filtrées. L'export est tracé." },
    ],
    questionsFrequentes: [{ question: "Où sont les candidatures terminées ?", reponse: "Choisissez « Processus clôturés » dans « Repérage »." }],
    sourceDonnees: ["Candidatures et entretiens (recrutement_candidatures, recrutement_entretiens)"],
    droitsAcces: [{ profil: "Équipe recrutement", acces: "Toutes les candidatures, ou celles du portefeuille selon le paramétrage." }],
    motsCles: ["candidature", "candidat", "étape", "colonnes", "doublon", "spontanée"],
    visite: [
      { cible: "recrutement-candidatures-actions", titre: "Saisir ou exporter", texte: "Ajoutez une candidature reçue par un autre canal, ou exportez la liste filtrée. Chaque export est tracé." },
      { cible: "recrutement-candidatures-filtres", titre: "Filtrer les candidatures", texte: "« Repérage » isole les candidatures en attente, les doublons possibles ou les processus clôturés." },
      { cible: "recrutement-candidatures-affichage", titre: "Colonnes ou liste", texte: "Les colonnes suivent le parcours. La liste ajoute les dates et l'ancienneté." },
      { cible: "recrutement-candidatures-liste", titre: "Les candidats", texte: "Cliquez sur un candidat pour ouvrir sa fiche. Cette consultation est tracée : la visite ne l'ouvre pas." },
    ],
  },
  {
    id: "recrutement-candidature-saisie",
    module: "Recrutement",
    onglet: "Pilotage recrutement > Candidatures > Saisir une candidature",
    chemin: "Recrutement > Pilotage recrutement > Candidatures > Saisir une candidature",
    adresse: "/recrutement?vue=production&onglet=candidatures&nouvelle=1",
    rolesAutorises: TOUS,
    droits: ["equipe"],
    objectif: "Enregistrer une candidature reçue hors de l'outil.",
    prerequis: ["Connaître l'origine des données du candidat."],
    etapesProcess: [{ titre: "Saisir une candidature", etapes: ["Choisissez l'offre, ou « Candidature spontanée ».", "Renseignez le prénom, le nom et l'e-mail.", "Indiquez l'origine des données et l'information donnée au candidat.", "Validez."] }],
    reglesEtBlocages: [
      "Prénom, nom, e-mail et origine des données sont obligatoires.",
      "Une offre clôturée n'est pas proposée.",
      "Le candidat doit être informé de l'usage de ses données (RGPD, art. 13 et 14).",
    ],
    actionsDisponibles: [{ libelle: "Fermer la saisie", effet: "Replie le formulaire, sans rien enregistrer." }],
    questionsFrequentes: [{ question: "Comment saisir un candidat venu d'une cooptation ?", reponse: "Ouvrez la cooptation, puis « Transformer en candidature » : les données sont reprises." }],
    sourceDonnees: ["Candidatures et documents (recrutement_candidatures, recrutement_documents)"],
    droitsAcces: [{ profil: "Équipe recrutement", acces: "Création de candidatures." }],
    motsCles: ["saisir une candidature", "spontanée", "CV", "origine des données", "RGPD"],
    visite: [
      { cible: "recrutement-candidature-saisie", titre: "Saisir une candidature", texte: "Choisissez l'offre, identifiez la personne et indiquez d'où viennent ses données. Rien n'est créé avant la validation." },
    ],
  },
  {
    id: "recrutement-candidature-fiche",
    module: "Recrutement",
    onglet: "Pilotage recrutement > Candidatures > fiche d'un candidat",
    chemin: "Recrutement > Pilotage recrutement > Candidatures > nom du candidat",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["equipe"],
    objectif: "Suivre un candidat : documents, entretiens, commentaires et décision.",
    prerequis: ["Appartenir à l'équipe recrutement."],
    etapesProcess: [
      { titre: "Faire avancer une candidature", etapes: ["Dans « Parcours », choisissez la nouvelle étape.", "Ajoutez un commentaire pour un retour en arrière, ou un motif pour un refus.", "Enregistrez."] },
      { titre: "Programmer un entretien", etapes: ["Ouvrez « Programmer un entretien ».", "Choisissez le type, la date, la durée et les intervenants.", "Validez : les intervenants sont prévenus."] },
    ],
    reglesEtBlocages: [
      "Un refus exige un motif de la liste ; « Autre » demande une précision.",
      "La décision finale exige de cocher la validation humaine (RGPD, art. 22).",
      "Un entretien est à venir, dure de 15 à 480 minutes et compte de 1 à 10 intervenants.",
      "La fusion de deux candidatures garde toutes les données. Elle est impossible si les deux viennent d'une cooptation.",
      "Les commentaires internes et le motif de refus ne sont jamais montrés aux managers.",
      "Consultation de la fiche et téléchargement des documents sont tracés.",
    ],
    actionsDisponibles: [
      { libelle: "Parcours", effet: "Change l'étape de la candidature." },
      { libelle: "Programmer un entretien", effet: "Crée l'entretien, fait avancer l'étape et prévient les intervenants." },
      { libelle: "Fusionner", effet: "Réunit un doublon avec la candidature affichée." },
      { libelle: "Consigner l'information de la personne", effet: "Enregistre la date et le moyen de l'information RGPD." },
    ],
    questionsFrequentes: [{ question: "Le manager voit-il mes commentaires ?", reponse: "Non. Sa vue se limite aux coordonnées, au CV, à la lettre et aux entretiens." }],
    sourceDonnees: ["Candidature, notes et documents (recrutement_candidatures, recrutement_candidature_notes, recrutement_documents)", "Entretiens (recrutement_entretiens, recrutement_entretien_intervenants)", "Historique (recrutement_historique)"],
    droitsAcces: [{ profil: "Équipe recrutement", acces: "Lecture et suivi, dans la limite du portefeuille." }],
    motsCles: ["candidat", "entretien", "étape", "refus", "fusion", "commentaire interne", "RGPD"],
    visite: [
      { cible: "recrutement-candidat-fiche", titre: "Le candidat", texte: "Coordonnées, origine, documents et suivi RGPD : date limite de conservation et information de la personne." },
      { cible: "recrutement-candidat-entretiens", titre: "Entretiens et évaluations", texte: "Programmez un entretien, puis suivez les avis et le compte rendu." },
      { cible: "recrutement-candidat-notes", titre: "Commentaires internes", texte: "Réservés à l'équipe recrutement : les managers ne les voient jamais." },
      { cible: "recrutement-candidat-parcours", titre: "Le parcours", texte: "Changez l'étape. Un refus demande un motif ; une décision finale, votre validation explicite." },
    ],
  },
  {
    id: "recrutement-indicateurs",
    module: "Recrutement",
    onglet: "Pilotage recrutement > Indicateurs",
    chemin: "Recrutement > Pilotage recrutement > Indicateurs",
    adresse: "/recrutement?vue=production&onglet=tableau",
    rolesAutorises: TOUS,
    droits: ["equipe"],
    objectif: "Mesurer l'activité de recrutement sur une période.",
    prerequis: ["Appartenir à l'équipe recrutement."],
    etapesProcess: [{ titre: "Analyser une période", etapes: ["Choisissez les dates, le service, le chargé ou le statut de l'offre.", "Cliquez sur « Appliquer ».", "Exportez les indicateurs si besoin."] }],
    reglesEtBlocages: [
      "Délai moyen : jours entre l'envoi de la demande, ou la création de l'offre, et le recrutement finalisé.",
      "Recrutements abandonnés : offres clôturées sans recrutement finalisé.",
      "Le filtre par chargé n'apparaît pas si vous êtes limité à votre portefeuille.",
    ],
    actionsDisponibles: [{ libelle: "Exporter les indicateurs", effet: "Télécharge les chiffres affichés. L'export est tracé." }],
    questionsFrequentes: [{ question: "Pourquoi le délai moyen affiche-t-il un tiret ?", reponse: "Aucun recrutement n'est finalisé avec les filtres choisis." }],
    sourceDonnees: ["Demandes, offres, candidatures et cooptations (recrutement_demandes, recrutement_offres, recrutement_candidatures, recrutement_cooptations)"],
    droitsAcces: [{ profil: "Équipe recrutement", acces: "Vision consolidée, ou limitée au portefeuille selon le paramétrage." }],
    motsCles: ["indicateurs", "tableau de bord", "délai moyen", "source", "répartition"],
    visite: [
      { cible: "recrutement-indicateurs-filtres", titre: "Choisir la période", texte: "Dates, service, chargé de recrutement et statut de l'offre s'appliquent à tout l'écran." },
      { cible: "recrutement-indicateurs-chiffres", titre: "Les chiffres clés", texte: "Demandes, offres, candidatures, recrutements finalisés et délai moyen." },
      { cible: "recrutement-indicateurs-repartitions", titre: "Les répartitions", texte: "Candidatures par source et par étape, puis activité par service et par type de contrat." },
    ],
  },
  {
    id: "recrutement-mon-equipe",
    module: "Recrutement",
    onglet: "Mon équipe",
    chemin: "Recrutement > Mon équipe ; pour l'équipe recrutement : Pilotage recrutement > Mon équipe",
    adresse: "/recrutement?onglet=mon-equipe",
    rolesAutorises: TOUS,
    droits: ["manager"],
    objectif: "Suivre les recrutements de vos équipes.",
    prerequis: ["Avoir le profil Manager ou au moins un collaborateur rattaché."],
    etapesProcess: [{ titre: "Suivre un poste", etapes: ["Filtrez par statut ou par équipe.", "Cliquez sur la carte du poste.", "Consultez ses candidatures."] }],
    reglesEtBlocages: ["Vous voyez votre périmètre hiérarchique, direct et indirect.", "Un recrutement sans offre renvoie vers la demande.", "Le filtre par équipe apparaît si vous encadrez d'autres managers."],
    actionsDisponibles: [{ libelle: "Filtrer", effet: "Affiche les recrutements en cours, clôturés, ou qui attendent votre action." }],
    questionsFrequentes: [{ question: "Pourquoi un recrutement est-il signalé en retard ?", reponse: "Aucune action n'a eu lieu depuis le délai paramétré, 10 jours par défaut." }],
    sourceDonnees: ["Demandes, offres et candidatures (recrutement_demandes, recrutement_offres, recrutement_candidatures)", "Hiérarchie (collaborateurs)"],
    droitsAcces: [{ profil: "Manager", acces: "Son périmètre hiérarchique, en lecture." }],
    motsCles: ["mon équipe", "suivi", "poste", "manager", "périmètre"],
    visite: [
      { cible: "recrutement-equipe-filtres", titre: "Filtrer les recrutements", texte: "En cours, clôturés, ou seulement ceux qui attendent une action de votre part." },
      { cible: "recrutement-equipe-liste", titre: "Les recrutements de vos équipes", texte: "Chaque carte donne l'étape, le nombre de candidatures et la prochaine action. Cliquez pour voir le poste." },
    ],
  },
  {
    id: "recrutement-mon-equipe-poste",
    module: "Recrutement",
    onglet: "Mon équipe > un poste",
    chemin: "Recrutement > Mon équipe > carte d'un poste",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["manager"],
    objectif: "Voir l'avancement d'un poste et ses candidatures.",
    prerequis: ["Le poste doit être dans votre périmètre."],
    etapesProcess: [{ titre: "Consulter les candidatures", etapes: ["Lisez l'état du poste.", "Cliquez sur un candidat pour ouvrir sa fiche limitée."] }],
    reglesEtBlocages: ["Selon le paramétrage, vous voyez les candidatures en vue limitée, ou seulement leur nombre."],
    actionsDisponibles: [{ libelle: "Candidatures d'un autre poste", effet: "Ouvre directement un autre poste de votre périmètre." }],
    questionsFrequentes: [{ question: "Pourquoi n'y a-t-il pas de détail ?", reponse: "Le paramétrage réserve le détail des candidatures à l'équipe recrutement." }],
    sourceDonnees: ["Offres et candidatures (recrutement_offres, recrutement_candidatures)"],
    droitsAcces: [{ profil: "Manager", acces: "Postes de son périmètre, en lecture." }],
    motsCles: ["poste", "candidatures du poste", "manager"],
    visite: [
      { cible: "recrutement-poste-resume", titre: "L'état du poste", texte: "Étape actuelle, chargé de recrutement et prochaine action." },
      { cible: "recrutement-poste-candidatures", titre: "Les candidatures du poste", texte: "Leur étape et la date du prochain entretien. La fiche d'un candidat est tracée à l'ouverture." },
    ],
  },
  {
    id: "recrutement-mon-equipe-candidat",
    module: "Recrutement",
    onglet: "Mon équipe > un candidat",
    chemin: "Recrutement > Mon équipe > carte d'un poste > nom du candidat",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["manager"],
    objectif: "Préparer un entretien avec un candidat de votre périmètre.",
    prerequis: ["Le paramétrage doit ouvrir les candidatures aux managers."],
    etapesProcess: [{ titre: "Préparer un entretien", etapes: ["Téléchargez le CV et la lettre.", "Consultez la date et la modalité de l'entretien.", "Après l'entretien, donnez votre avis si le formulaire est affiché."] }],
    reglesEtBlocages: [
      "Commentaires internes, évaluations et motif de refus ne sont pas visibles.",
      "L'avis n'est proposé qu'aux intervenants de l'entretien, et si le paramétrage le permet (désactivé par défaut).",
      "Consultation et téléchargements sont tracés.",
    ],
    actionsDisponibles: [{ libelle: "Télécharger un document", effet: "Ouvre le CV ou la lettre. Le téléchargement est tracé." }],
    questionsFrequentes: [{ question: "Puis-je refuser un candidat ?", reponse: "Non. Vous donnez un avis ; l'équipe recrutement décide." }],
    sourceDonnees: ["Candidatures, documents et entretiens (recrutement_candidatures, recrutement_documents, recrutement_entretiens)"],
    droitsAcces: [{ profil: "Manager", acces: "Vue limitée aux candidats de son périmètre." }],
    motsCles: ["candidat", "CV", "entretien", "avis", "manager"],
    visite: [
      { cible: "recrutement-poste-candidat", titre: "Le candidat", texte: "Coordonnées, CV et lettre. Les commentaires internes de l'équipe recrutement ne sont pas affichés." },
      { cible: "recrutement-poste-entretiens", titre: "Les entretiens", texte: "Date, durée et modalité. Selon le paramétrage, vous donnez votre avis si vous y participez." },
    ],
  },
  {
    id: "recrutement-cooptations-recues",
    module: "Recrutement",
    onglet: "Cooptation > Cooptations reçues",
    chemin: "Recrutement > Cooptation > Cooptations reçues",
    adresse: "/recrutement?vue=production&onglet=cooptations",
    rolesAutorises: TOUS,
    droits: ["equipe"],
    objectif: "Suivre et traiter les personnes recommandées par les salariés.",
    prerequis: ["Appartenir à l'équipe recrutement."],
    etapesProcess: [{ titre: "Trouver une cooptation", etapes: ["Choisissez « En cours » ou « Archives ».", "Filtrez par offre, statut, dates ou signalement : la liste change aussitôt.", "Cliquez sur le nom de la personne recommandée."] }],
    reglesEtBlocages: ["Statuts : Reçue, Étudiée, Retenue, Non retenue.", "Une cooptation Retenue ou Non retenue rejoint les archives.", "Un doublon est signalé à l'équipe recrutement seulement, jamais au salarié."],
    actionsDisponibles: [{ libelle: "Exporter (Excel / CSV)", effet: "Télécharge les cooptations filtrées, en cours et archivées. L'export est tracé." }],
    questionsFrequentes: [{ question: "Qui calcule et verse la prime ?", reponse: "L'outil affiche seulement son montant. Aucun versement n'y est fait." }],
    sourceDonnees: ["Cooptations (recrutement_cooptations)", "Offres (recrutement_offres)"],
    droitsAcces: [{ profil: "Équipe recrutement", acces: "Toutes les cooptations, ou celles du portefeuille selon le paramétrage." }],
    motsCles: ["cooptation", "recommandation", "archives", "doublon", "prime"],
    visite: [
      { cible: "recrutement-cooptations-chiffres", titre: "Les cooptations en chiffres", texte: "Reçues, à traiter, transformées en candidature et retenues." },
      { cible: "recrutement-cooptations-vues", titre: "En cours ou archives", texte: "Une cooptation retenue ou non retenue quitte la liste en cours." },
      { cible: "recrutement-cooptations-filtres", titre: "Filtrer et exporter", texte: "La liste se met à jour dès qu'un filtre change. L'export est tracé." },
      { cible: "recrutement-cooptations-liste", titre: "Les personnes recommandées", texte: "Cliquez sur un nom pour traiter la cooptation. Cette consultation est tracée : la visite ne l'ouvre pas." },
    ],
  },
  {
    id: "recrutement-cooptation-fiche",
    module: "Recrutement",
    onglet: "Cooptation > Cooptations reçues > une cooptation",
    chemin: "Recrutement > Cooptation > Cooptations reçues > nom de la personne",
    adresse: null,
    rolesAutorises: TOUS,
    droits: ["equipe"],
    objectif: "Étudier une recommandation et informer le salarié de la décision.",
    prerequis: ["Appartenir à l'équipe recrutement."],
    etapesProcess: [
      { titre: "Poursuivre avec la personne", etapes: ["Cliquez sur « Transformer en candidature ».", "Informez la personne dans le mois (RGPD, art. 14).", "Suivez-la ensuite dans « Candidatures »."] },
      { titre: "Clôturer la cooptation", etapes: ["Choisissez « Retenue » ou « Non retenue ».", "Écrivez le message au salarié, et le motif si la personne n'est pas retenue.", "Cochez la validation humaine, puis enregistrez."] },
    ],
    reglesEtBlocages: [
      "Le message au salarié est obligatoire pour clôturer ; il arrive dans « Mes échanges ».",
      "« Non retenue » exige un motif confidentiel, jamais montré au salarié.",
      "Un retour en arrière exige un commentaire.",
      "L'évaluation reste réservée à l'équipe recrutement.",
      "Consultation et téléchargement du CV sont tracés.",
    ],
    actionsDisponibles: [
      { libelle: "Transformer en candidature", effet: "Crée la candidature et passe la cooptation à « Étudiée »." },
      { libelle: "Enregistrer", effet: "Garde le statut, le message et l'évaluation." },
      { libelle: "Télécharger le CV", effet: "Récupère le CV joint, avec trace." },
    ],
    questionsFrequentes: [{ question: "Que voit le salarié ?", reponse: "Seulement « En cours de traitement », puis « Recrutement clôturé » et votre message." }],
    sourceDonnees: ["Cooptation et CV (recrutement_cooptations, recrutement_cv)", "Historique (recrutement_historique)"],
    droitsAcces: [{ profil: "Équipe recrutement", acces: "Lecture et traitement, dans la limite du portefeuille." }],
    motsCles: ["cooptation", "transformer", "retenue", "non retenue", "message", "évaluation"],
    visite: [
      { cible: "recrutement-cooptation-detail", titre: "La recommandation", texte: "Personne, offre, relation avec le salarié et motivation, avec l'alerte de doublon éventuelle." },
      { cible: "recrutement-cooptation-traitement", titre: "Traiter la cooptation", texte: "Transformez-la en candidature ou clôturez-la. Le salarié reçoit alors votre message, jamais le motif." },
      { cible: "recrutement-cooptation-historique", titre: "L'historique", texte: "Chaque action est datée et signée." },
    ],
  },
  {
    id: "recrutement-offres-coopter",
    module: "Recrutement",
    onglet: "Offres à coopter",
    chemin: "Recrutement > Offres à coopter ; pour l'équipe recrutement : Cooptation > Offres à coopter",
    adresse: "/recrutement?onglet=offres",
    rolesAutorises: TOUS,
    objectif: "Découvrir les postes pour lesquels vous pouvez recommander quelqu'un.",
    prerequis: ["Aucun : l'onglet est ouvert à tous les salariés."],
    etapesProcess: [{ titre: "Recommander une personne", etapes: ["Filtrez par service, contrat ou lieu.", "Ouvrez l'offre.", "Remplissez le formulaire de cooptation, puis envoyez."] }],
    reglesEtBlocages: ["Seules les offres publiées, ouvertes à la cooptation et dans leur période sont affichées.", "La liste se met à jour seule."],
    actionsDisponibles: [
      { libelle: "Ouvrir une offre", effet: "Affiche les missions, les compétences et le formulaire." },
      { libelle: "Effacer les filtres", effet: "Affiche de nouveau toutes les offres ouvertes." },
    ],
    questionsFrequentes: [{ question: "Une offre a disparu. Pourquoi ?", reponse: "Elle a été suspendue ou clôturée, ou sa période de cooptation est terminée." }],
    sourceDonnees: ["Offres ouvertes à la cooptation (recrutement_offres)"],
    droitsAcces: [{ profil: "Tous", acces: "Lecture des offres ouvertes à la cooptation." }],
    motsCles: ["offre", "coopter", "recommander", "prime", "catalogue"],
    visite: [
      { cible: "recrutement-catalogue-filtres", titre: "Filtrer les offres", texte: "Service, type de contrat et lieu : la liste change aussitôt." },
      { cible: "recrutement-catalogue-liste", titre: "Les offres à coopter", texte: "Ouvrez une offre pour lire ses missions et recommander une personne. La prime éventuelle est indiquée sur la carte." },
    ],
  },
  {
    id: "recrutement-offre-coopter",
    module: "Recrutement",
    onglet: "Offres à coopter > une offre",
    chemin: "Recrutement > Offres à coopter > intitulé de l'offre",
    adresse: null,
    rolesAutorises: TOUS,
    objectif: "Lire une offre, la partager et recommander une personne.",
    prerequis: ["Avoir l'accord de la personne recommandée."],
    etapesProcess: [{ titre: "Déposer une cooptation", etapes: ["Renseignez le prénom, le nom et l'e-mail de la personne.", "Indiquez votre relation, votre motivation et un commentaire.", "Attestez que la personne est informée.", "Cliquez sur « Envoyer ma recommandation »."] }],
    reglesEtBlocages: [
      "Prénom, nom, e-mail, relation, motivation et attestation sont obligatoires. Le commentaire l'est aussi par défaut.",
      "La relation « Autre » demande une précision.",
      "Téléphone, profil LinkedIn et CV sont facultatifs. CV en PDF de 900 Ko au plus, par défaut.",
      "Vous ne pouvez pas vous recommander vous-même.",
      "Prime par défaut, par personne : 500 € en stage, alternance ou CDD, 1 000 € en CDI, 1 500 € pour un poste de manager. Elle est due après la période d'essai.",
    ],
    actionsDisponibles: [
      { libelle: "Envoyer ma recommandation", effet: "Transmet la cooptation à l'équipe recrutement." },
      { libelle: "Copier le lien de l'offre", effet: "Copie l'adresse de l'offre, à envoyer à un collègue." },
    ],
    questionsFrequentes: [{ question: "Puis-je modifier ma recommandation après l'envoi ?", reponse: "Non. Contactez l'équipe recrutement par « Mes échanges »." }],
    sourceDonnees: ["Offre (recrutement_offres)", "Cooptations et CV (recrutement_cooptations, recrutement_cv)"],
    droitsAcces: [{ profil: "Tous", acces: "Lecture de l'offre et dépôt d'une cooptation." }],
    motsCles: ["coopter", "recommander", "formulaire", "CV", "prime", "partager"],
    visite: [
      { cible: "recrutement-offre-lecture", titre: "L'offre", texte: "Missions, compétences recherchées, prime éventuelle et lien à partager." },
      { cible: "recrutement-offre-formulaire", titre: "Recommander une personne", texte: "Présentez la personne et votre relation avec elle. Elle doit être informée et d'accord avant l'envoi." },
    ],
  },
  {
    id: "recrutement-mes-cooptations",
    module: "Recrutement",
    onglet: "Mes cooptations",
    chemin: "Recrutement > Mes cooptations ; pour l'équipe recrutement : Cooptation > Mes cooptations",
    adresse: "/recrutement?onglet=mes-cooptations",
    rolesAutorises: TOUS,
    objectif: "Suivre les personnes que vous avez recommandées.",
    prerequis: ["Avoir déposé au moins une cooptation."],
    etapesProcess: [{ titre: "Connaître la décision", etapes: ["Regardez l'état de la cooptation.", "Une fois le recrutement clôturé, lisez le message reçu dans « Mes échanges »."] }],
    reglesEtBlocages: ["Vous voyez « En cours de traitement » ou « Recrutement clôturé », sans autre détail.", "Une cooptation clôturée se trouve dans « Archives »."],
    actionsDisponibles: [{ libelle: "En cours / Archives", effet: "Sépare les cooptations en cours d'étude de celles qui sont clôturées." }],
    questionsFrequentes: [{ question: "Pourquoi le motif n'est-il pas affiché ?", reponse: "Il est confidentiel. Seul le message de l'équipe recrutement vous est adressé." }],
    sourceDonnees: ["Vos cooptations (recrutement_cooptations)"],
    droitsAcces: [{ profil: "Tous", acces: "Ses propres cooptations seulement." }],
    motsCles: ["mes cooptations", "suivi", "archives", "décision"],
    visite: [
      { cible: "recrutement-mes-vues", titre: "En cours ou archives", texte: "Une cooptation rejoint les archives quand le recrutement est clôturé." },
      { cible: "recrutement-mes-liste", titre: "Vos recommandations", texte: "La décision finale vous parvient par message, dans « Mes échanges »." },
    ],
  },
  {
    id: "recrutement-suivi-equipe",
    module: "Recrutement",
    onglet: "Suivi de mon équipe",
    chemin: "Recrutement > Suivi de mon équipe ; pour l'équipe recrutement : Cooptation > Suivi de mon équipe",
    adresse: "/recrutement?onglet=suivi-equipe",
    rolesAutorises: TOUS,
    droits: ["managerPoste"],
    objectif: "Suivre les cooptations reçues sur les postes dont vous êtes le manager.",
    prerequis: ["Être désigné manager du poste sur au moins une offre."],
    etapesProcess: [{ titre: "Suivre les cooptations d'un poste", etapes: ["Choisissez « En cours » ou « Archives ».", "Lisez le statut de chaque personne recommandée."] }],
    reglesEtBlocages: ["Lecture seule : l'équipe recrutement traite les cooptations.", "Motif et évaluation ne sont pas affichés."],
    actionsDisponibles: [{ libelle: "En cours / Archives", effet: "Sépare les cooptations à l'étude de celles qui sont traitées." }],
    questionsFrequentes: [{ question: "Pourquoi cet onglet n'apparaît-il pas chez mon collègue manager ?", reponse: "Il n'est le manager d'aucune offre." }],
    sourceDonnees: ["Cooptations de vos postes (recrutement_cooptations, recrutement_offres)"],
    droitsAcces: [{ profil: "Manager d'un poste à pourvoir", acces: "Cooptations de ses postes, en lecture." }],
    motsCles: ["suivi", "équipe", "cooptation", "manager du poste"],
    visite: [
      { cible: "recrutement-suivi-vues", titre: "En cours ou archives", texte: "Les cooptations traitées passent dans les archives." },
      { cible: "recrutement-suivi-liste", titre: "Les cooptations de vos postes", texte: "Personne recommandée, salarié à l'origine et statut. Le traitement reste assuré par l'équipe recrutement." },
    ],
  },
];

/** `page` : identifiant de l'écran qui porte le bloc ; null : bloc présent sur tous les écrans du module. */
export type EtapeParcours = { cible: string; titre: string; texte: string; page: string | null; adresse: string | null };

const ouvert = (droits: DroitFiche[] | undefined, acquis: DroitFiche[]) => !droits || droits.some((d) => acquis.includes(d));
const ADRESSES = new Map(FICHES_RECRUTEMENT.map((f) => [f.id, f.adresse]));

export const fichesPour = (acquis: DroitFiche[]): FicheUtilisation[] => FICHES_RECRUTEMENT.filter((f) => ouvert(f.droits, acquis));

/** Écran que la visite n'ouvre jamais : lancée depuis lui, elle y reste. */
export const visiteSurPlace = (page: string): boolean => ADRESSES.get(page) == null;

/**
 * Étapes de la visite pour les droits du compte connecté, depuis l'écran `page`. Depuis un écran que la visite ne rouvrirait pas
 * (`visiteSurPlace`), elle ne présente que celui-ci ; ailleurs, elle parcourt tous les écrans qu'elle peut ouvrir.
 */
export function construireVisite(acquis: DroitFiche[], page: string): EtapeParcours[] {
  const surPlace = visiteSurPlace(page);
  return fichesPour(acquis).flatMap((f) => {
    const ecran = f.onglet === null ? null : f.id;
    if (ecran !== null && (surPlace ? ecran !== page : f.adresse === null)) return [];
    return f.visite.filter((e) => ouvert(e.droits, acquis)).map((e) => ({ cible: e.cible, titre: e.titre, texte: e.texte, page: ecran, adresse: f.adresse }));
  });
}
