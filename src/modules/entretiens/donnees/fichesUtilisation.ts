/**
 * Fiches d'utilisation du module Entretiens & Performance : textes de la visite guidée (`visite`), et future base de
 * connaissances d'un chatbot. Texte seul, sans import ni donnée personnelle, pour être lu tel quel par un autre outil.
 * Miroir lisible : docs/FICHES_UTILISATION_ENTRETIENS.md, à tenir à jour avec ce fichier.
 */

export type RoleFiche = "COLLABORATEUR" | "MANAGER" | "RH_ADMIN";
export const LIBELLES_ROLE: Record<RoleFiche, string> = {
  COLLABORATEUR: "Collaborateur",
  MANAGER: "Manager ou évaluateur",
  RH_ADMIN: "RH / Admin",
};

export type EtapeVisite = {
  /** Valeur de l'attribut `data-tour` du bloc mis en surbrillance. */
  cible: string;
  titre: string;
  texte: string;
};

export type FicheUtilisation = {
  id: string;
  module: "Entretiens & Performance";
  /** Nom de l'onglet ou de la page, ou null pour la présentation générale du module. */
  onglet: string | null;
  rolesAutorises: RoleFiche[];
  objectif: string;
  actionsPrincipales: string[];
  processEtapes: string[];
  reglesCles: string[];
  motsCles: string[];
  /** Étapes de la visite guidée, dans l'ordre ; vide si la page n'en a pas. */
  visite: EtapeVisite[];
};

const MODULE = "Entretiens & Performance";
const TOUS: RoleFiche[] = ["COLLABORATEUR", "MANAGER", "RH_ADMIN"];

/** Présentation générale du module. Ses étapes de visite portent sur des blocs présents dans tous les onglets. */
export const FICHE_MODULE: FicheUtilisation = {
  id: "entretiens",
  module: MODULE,
  onglet: null,
  rolesAutorises: TOUS,
  objectif: "Préparer, mener et signer les entretiens annuels, les points de mi-année et les entretiens de parcours professionnel, puis suivre les objectifs et les talents.",
  actionsPrincipales: [
    "Consulter, compléter et signer ses propres entretiens dans « Mes entretiens ».",
    "Évaluer ses collaborateurs depuis « Mon équipe » (managers et évaluateurs désignés).",
    "Lancer et piloter les campagnes dans « Campagnes » (RH / Admin).",
    "Positionner les salariés selon leur performance et leur potentiel dans « 9-box & Talents » (RH / Admin).",
    "Régler les compétences, les échelles de notes et les seuils de la matrice dans le module Paramétrage (RH / Admin).",
    "Lancer la « Visite guidée » en haut de la page pour découvrir les onglets, étape par étape.",
  ],
  processEtapes: [
    "Les RH ouvrent une campagne : un dossier d'entretien est créé pour chaque salarié concerné, avec son manager comme évaluateur.",
    "L'évaluateur remplit le bilan, les compétences, les objectifs et l'évaluation globale, puis soumet le dossier au collaborateur.",
    "Le collaborateur reçoit une notification, complète ses réponses et clique sur « Vu et pris connaissance ».",
    "L'évaluateur clique sur « Finaliser » ; cette validation et celle du collaborateur peuvent se faire dans n'importe quel ordre.",
    "Une fois les deux validations posées, le dossier est signé et verrouillé, et son PDF officiel est disponible.",
    "L'avancement des objectifs se suit ensuite toute l'année dans le dossier signé.",
  ],
  reglesCles: [
    "Les onglets visibles dépendent du profil : un collaborateur voit « Mes entretiens » ; un manager, un salarié encadrant ou un évaluateur désigné voit aussi « Mon équipe » ; les RH / Admin voient les quatre onglets.",
    "Un dossier ne s'ouvre que pour le collaborateur concerné, son évaluateur et les RH / Admin.",
    "Statuts d'un dossier, dans l'ordre : Brouillon, En cours, Soumis, Signé.",
    "Nul n'évalue son propre entretien.",
    "L'entretien de parcours professionnel ne porte pas sur l'évaluation du travail (Code du travail, art. L6315-1) : il ne comporte ni objectifs ni évaluation globale.",
  ],
  motsCles: ["entretien annuel", "mi-année", "parcours professionnel", "évaluation", "performance", "campagne", "rôles", "droits", "visite guidée"],
  visite: [
    {
      cible: "onglets",
      titre: "Vos rubriques",
      texte: "Le module est organisé en rubriques. Seules celles auxquelles votre profil donne accès sont affichées.",
    },
  ],
};

/** Une fiche par onglet, indexée par la clé d'onglet de l'URL (`/entretiens?onglet=…`). */
const FICHES_ONGLETS = {
  "mes-entretiens": {
    id: "entretiens-mes-entretiens",
    module: MODULE,
    onglet: "Mes entretiens",
    rolesAutorises: TOUS,
    objectif: "Retrouver tous ses entretiens, en cours et passés, et répondre à ceux qui attendent une action.",
    actionsPrincipales: [
      "Voir la campagne, le type d'entretien, la date de clôture, l'évaluateur et le statut de chaque entretien.",
      "Repérer les entretiens « À compléter et valider ».",
      "Ouvrir un entretien avec le bouton « Ouvrir ».",
    ],
    processEtapes: [
      "Ouvrez l'entretien de la campagne en cours.",
      "Préparez votre bilan et vos souhaits d'évolution : ils se remplissent dès l'ouverture de la campagne.",
      "Quand votre évaluateur a soumis l'entretien, lisez son évaluation et ajoutez votre commentaire si vous le souhaitez.",
      "Cliquez sur « Vu et pris connaissance », puis confirmez.",
    ],
    reglesCles: [
      "Les campagnes ouvertes s'affichent en premier.",
      "L'onglet ne montre que ses propres entretiens, même pour un RH / Admin : il reste vide si aucune campagne ne le compte dans sa population.",
      "L'évaluation du manager reste masquée tant qu'il ne l'a pas soumise.",
      "Après « Vu et pris connaissance », le collaborateur ne peut plus modifier ses réponses.",
    ],
    motsCles: ["mes entretiens", "à compléter", "valider", "prise de connaissance", "évaluateur", "historique"],
    visite: [
      {
        cible: "mes-entretiens",
        titre: "Mes entretiens",
        texte: "Vos entretiens s'affichent ici dès qu'une campagne vous concerne, avec leur évaluateur, leur date de clôture et leur statut.",
      },
      {
        cible: "ouvrir-entretien",
        titre: "Ouvrir un entretien",
        texte:
          "Le dossier tient sur une seule page. Vous y complétez votre bilan et vos souhaits, puis vous validez l'évaluation soumise. Une fois signé, vous y exportez le PDF et, sauf pour un parcours professionnel, vous y suivez vos objectifs.",
      },
    ],
  },
  equipe: {
    id: "entretiens-mon-equipe",
    module: MODULE,
    onglet: "Mon équipe",
    rolesAutorises: ["MANAGER", "RH_ADMIN"],
    objectif: "Mener les entretiens de ses collaborateurs directs et des salariés dont on est l'évaluateur désigné.",
    actionsPrincipales: [
      "Voir les entretiens de l'équipe, regroupés par campagne, avec leur statut.",
      "Repérer les entretiens « En retard », non signés après la date de clôture.",
      "Cliquer sur une ligne pour ouvrir le dossier et l'évaluer.",
    ],
    processEtapes: [
      "Cliquez sur le salarié à évaluer.",
      "Remplissez le bilan du manager et les notes de compétences, puis, sauf pour un parcours professionnel, les objectifs et l'évaluation globale.",
      "Enregistrez autant de fois que nécessaire, puis cliquez sur « Soumettre au collaborateur ».",
      "Cliquez sur « Finaliser » une fois l'échange terminé.",
    ],
    reglesCles: [
      "L'onglet s'affiche pour un manager, pour tout salarié qui encadre au moins une personne et pour un évaluateur désigné.",
      "L'évaluateur d'un dossier reste le même si le salarié change de manager : le nouveau manager voit la ligne sans pouvoir l'ouvrir.",
      "Seuls les salariés encore présents sont listés.",
      "Un profil RH / Admin n'élargit pas cette liste : les entretiens de toute l'entreprise se suivent dans « Campagnes ».",
    ],
    motsCles: ["équipe", "manager", "évaluateur", "évaluer", "retard", "subordonnés"],
    visite: [
      {
        cible: "equipe",
        titre: "Mon équipe",
        texte: "Les entretiens de vos collaborateurs directs et ceux que vous devez évaluer, regroupés par campagne, avec leur statut.",
      },
      {
        cible: "equipe-dossier",
        titre: "Mener un entretien",
        texte: "Cliquez sur une ligne pour ouvrir le dossier : bilan, compétences et, sauf pour un parcours professionnel, 3 à 5 objectifs totalisant 100 % et évaluation globale. Soumettez-le au collaborateur, puis finalisez-le.",
      },
    ],
  },
  campagnes: {
    id: "entretiens-campagnes",
    module: MODULE,
    onglet: "Campagnes",
    rolesAutorises: ["RH_ADMIN"],
    objectif: "Créer les campagnes d'entretiens, suivre leur avancement et relancer les évaluateurs.",
    actionsPrincipales: [
      "Créer une campagne avec « Nouvelle campagne » : nom, type, dates et population concernée (tous, un service ou un type de contrat).",
      "Choisir une campagne pour afficher son avancement et le nombre de dossiers par statut.",
      "Relancer un évaluateur : il reçoit une notification qui liste ses entretiens non signés.",
      "Filtrer les entretiens restants (statut, à assigner, parcours professionnel dû) et déplier un évaluateur pour voir ses dossiers.",
      "Assigner un évaluateur à un dossier qui n'en a pas, ou dont l'évaluateur a quitté l'entreprise.",
      "Ouvrir n'importe quel dossier en cliquant sur le nom du salarié.",
      "Clôturer une campagne ouverte.",
    ],
    processEtapes: [
      "Cliquez sur « Nouvelle campagne » et renseignez le formulaire : les dossiers sont générés aussitôt.",
      "Assignez un évaluateur aux dossiers « Sans évaluateur ».",
      "Suivez la part de dossiers signés et les entretiens restants, regroupés par évaluateur.",
      "Relancez les évaluateurs en retard.",
      "Cliquez sur « Clôturer la campagne » et confirmez.",
    ],
    reglesCles: [
      "Une campagne clôturée ne peut pas être rouverte, et ses dossiers non signés ne peuvent plus être modifiés ni signés.",
      "L'évaluateur ne peut plus changer si le dossier est signé ou déjà finalisé, ou si la campagne est clôturée.",
      "Un évaluateur assigné doit être un salarié actif, différent du collaborateur évalué. Il n'est pas prévenu automatiquement : utilisez « Relancer ».",
      "Pour une campagne « Parcours professionnel », un badge signale les entretiens dus selon les délais réglés dans le Paramétrage.",
      "Une campagne « Parcours professionnel » génère des dossiers sans objectifs ni évaluation globale : elle n'alimente pas la matrice 9-box.",
    ],
    motsCles: ["campagne", "créer", "population", "avancement", "relance", "retardataires", "sans évaluateur", "assigner", "clôturer", "parcours professionnel"],
    visite: [
      {
        cible: "nouvelle-campagne",
        titre: "Créer une campagne",
        texte: "Choisissez le type, les dates et la population : un dossier est généré pour chaque salarié concerné, avec son manager comme évaluateur.",
      },
      {
        cible: "liste-campagnes",
        titre: "Vos campagnes",
        texte: "Chaque carte montre la part de dossiers signés. Cliquez sur une campagne pour afficher son suivi détaillé.",
      },
      {
        cible: "suivi-campagne",
        titre: "Suivre l'avancement",
        texte: "Le nombre de dossiers par statut. Une campagne ouverte se clôture ici ; c'est définitif : ses dossiers non signés sont alors figés.",
      },
      {
        cible: "restants-campagne",
        titre: "Relancer et assigner",
        texte: "Les entretiens à signer, une ligne par évaluateur : dépliez-la pour voir ses dossiers. Relancez un évaluateur en un clic, ou assignez-en un aux dossiers qui n'en ont plus.",
      },
    ],
  },
  "9box": {
    id: "entretiens-9box-talents",
    module: MODULE,
    onglet: "9-box & Talents",
    rolesAutorises: ["RH_ADMIN"],
    objectif: "Situer les salariés selon leur performance et leur potentiel, pour préparer la gestion des talents.",
    actionsPrincipales: [
      "Filtrer la matrice par service et par campagne, ou garder la dernière note signée de chacun.",
      "Lire le nombre de salariés et leurs noms dans chacune des 9 cases.",
      "Cliquer sur un salarié pour définir ou modifier son potentiel et le motif.",
      "Compléter les salariés de la liste « À positionner ».",
    ],
    processEtapes: [
      "Choisissez le service et l'évaluation à retenir.",
      "Cliquez sur un salarié, dans une case ou dans « À positionner ».",
      "Choisissez son potentiel, de 1 à 3, et précisez le motif.",
      "Enregistrez : la matrice se met à jour aussitôt.",
    ],
    reglesCles: [
      "La performance (Faible, Moyen, Élevé) est calculée à partir de l'évaluation globale signée, selon les seuils du Paramétrage.",
      "Le potentiel est saisi par les RH / Admin ; il n'apparaît pas dans le dossier d'entretien et seuls les RH / Admin le voient.",
      "Un salarié sans note signée ou sans potentiel n'est pas dans la grille : il figure dans « À positionner ».",
      "« À positionner » sépare les salariés notés dont le potentiel reste à définir et ceux qui n'ont pas encore de note signée.",
      "Avec un filtre de campagne, seuls les salariés qui ont un dossier dans cette campagne sont affichés.",
      "Les campagnes « Parcours professionnel » ne sont ni proposées dans le filtre ni prises en compte dans la performance : cet entretien n'évalue pas le travail.",
    ],
    motsCles: ["9-box", "matrice", "talents", "performance", "potentiel", "à positionner", "motif", "seuils"],
    visite: [
      {
        cible: "9box-filtres",
        titre: "Filtrer la matrice",
        texte: "Affichez un service ou une campagne précise. Par défaut, la matrice retient la dernière note signée de chaque salarié.",
      },
      {
        cible: "9box-grille",
        titre: "La matrice 9-box",
        texte: "La performance vient de l'évaluation globale signée, le potentiel est saisi par les RH. Cliquez sur un salarié pour modifier son potentiel.",
      },
      {
        cible: "9box-a-positionner",
        titre: "À positionner",
        texte: "Les salariés à qui il manque une note signée ou un potentiel. Cliquez sur un nom pour définir son potentiel.",
      },
    ],
  },
} satisfies Record<string, FicheUtilisation>;

/** Page d'un dossier, `/entretiens/[id]` : décrite dans la visite par « Ouvrir un entretien » et « Mener un entretien ». */
export const FICHE_DOSSIER: FicheUtilisation = {
  id: "entretiens-dossier",
  module: MODULE,
  onglet: "Dossier d'entretien",
  rolesAutorises: TOUS,
  objectif: "Mener un entretien de bout en bout sur une seule page : saisie, validation par les deux parties, suivi des objectifs et historique.",
  actionsPrincipales: [
    "Section 1 « Bilan de l'année » : bilan du manager et bilan du collaborateur, chacun remplissant le sien.",
    "Section 2 « Compétences » : notes de 1 à 5 et commentaires, saisis par l'évaluateur.",
    "Section 3 « Objectifs N+1 » : 3 à 5 objectifs avec indicateur, échéance et poids, saisis par l'évaluateur. Absente d'un parcours professionnel.",
    "Section 4 « Souhaits d'évolution » : mobilité interne, formation souhaitée et évolution de poste, remplis par le collaborateur.",
    "Section 5 « Évaluation globale » : note de 1 à 5, attribuée par l'évaluateur. Absente d'un parcours professionnel.",
    "Dossier signé : « Ajouter un point d'avancement » sous chaque objectif, avec un statut (Non démarré, En cours, Atteint, Non atteint) et un commentaire.",
    "« Évolution & historique » : courbe de l'évaluation globale, notes par compétence avec leur tendance, et objectifs du précédent entretien signé.",
    "Dossier signé : exporter le PDF officiel, avec les sections de l'entretien et les deux validations horodatées.",
  ],
  processEtapes: [
    "L'évaluateur remplit son bilan, les compétences, les objectifs et l'évaluation globale (bilan et compétences seulement pour un parcours professionnel). La première sauvegarde passe le dossier de « Brouillon » à « En cours ».",
    "L'évaluateur clique sur « Soumettre au collaborateur » : ses réponses sont figées et le collaborateur est notifié.",
    "Le collaborateur complète son bilan, ses souhaits d'évolution et son commentaire, puis clique sur « Vu et pris connaissance ».",
    "L'évaluateur clique sur « Finaliser », avant ou après la validation du collaborateur.",
    "La seconde validation signe le dossier : il est verrouillé et les deux parties sont notifiées.",
    "Pendant l'année, ajoutez des points d'avancement sur les objectifs.",
  ],
  reglesCles: [
    "Pour soumettre un entretien annuel ou un point de mi-année : bilan du manager rempli, 3 à 5 objectifs complets dont les poids totalisent exactement 100 %, et évaluation globale attribuée.",
    "Parcours professionnel : 3 sections (bilan, compétences, souhaits d'évolution), sans objectifs ni évaluation globale. Pour le soumettre, seul le bilan du manager est obligatoire.",
    "Le collaborateur ne peut modifier ni les notes, ni les objectifs, ni le bilan du manager, ni l'évaluation globale.",
    "Les RH / Admin consultent tous les dossiers, sans modifier un entretien dont ils ne sont ni le collaborateur ni l'évaluateur.",
    "Un dossier signé n'est plus modifiable. Seul l'avancement des objectifs reste ouvert au collaborateur, à l'évaluateur et aux RH / Admin, même après la clôture de la campagne.",
    "Un point d'avancement doit changer le statut ou contenir un commentaire ; il ne se modifie pas et ne se supprime pas.",
    "L'historique compare les entretiens signés jusqu'à la campagne du dossier ouvert, 6 au plus.",
    "L'historique ne mélange pas les parcours professionnels et les évaluations : un parcours professionnel n'est comparé qu'aux précédents parcours professionnels.",
    "Tendance d'une compétence : écart entre ses deux dernières notes (↗ en hausse, → stable, ↘ en baisse).",
  ],
  motsCles: [
    "dossier", "formulaire", "bilan", "compétences", "objectifs", "poids", "100 %", "souhaits", "note globale", "soumettre",
    "vu et pris connaissance", "finaliser", "signature", "verrouillé", "point d'avancement", "évolution", "tendance", "PDF",
  ],
  visite: [],
};

export type OngletVisite = keyof typeof FICHES_ONGLETS;
/** Étape placée dans son onglet, telle que jouée par `VisiteGuidee` ; null : bloc présent dans tous les onglets. */
export type EtapeParcours = EtapeVisite & { onglet: OngletVisite | null };

/**
 * Visite du profil connecté : `onglets` est la liste des onglets réellement affichés, calculée par le serveur selon les
 * droits. Aucune étape ne peut donc viser un onglet absent de la page.
 */
export function construireVisite(onglets: readonly string[]): EtapeParcours[] {
  const ordre = Object.keys(FICHES_ONGLETS) as OngletVisite[];
  return [
    ...FICHE_MODULE.visite.map((e) => ({ ...e, onglet: null })),
    ...ordre.filter((o) => onglets.includes(o)).flatMap((o) => FICHES_ONGLETS[o].visite.map((e) => ({ ...e, onglet: o }))),
  ];
}

/** Toutes les fiches du module, présentation générale en tête. */
export const FICHES_ENTRETIENS: FicheUtilisation[] = [FICHE_MODULE, ...Object.values(FICHES_ONGLETS), FICHE_DOSSIER];
