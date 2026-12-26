/**
 * Fiches d'utilisation du module Paie : textes de la visite guidée (`visite`), et future base de connaissances d'un chatbot.
 * Texte seul, sans import ni donnée personnelle, pour être lu tel quel par un autre outil.
 * Miroir lisible : docs/FICHES_UTILISATION_PAIE.md, à tenir à jour avec ce fichier.
 */

export type RoleFiche = "COLLABORATEUR" | "MANAGER" | "RH_ADMIN";
export const LIBELLES_ROLE: Record<RoleFiche, string> = {
  COLLABORATEUR: "Collaborateur",
  MANAGER: "Manager",
  RH_ADMIN: "RH / Admin",
};

export type EtapeVisite = {
  /** Valeur de l'attribut `data-tour` du bloc mis en surbrillance. */
  cible: string;
  titre: string;
  texte: string;
  /** Profils concernés ; absent : tous ceux de la fiche. */
  roles?: RoleFiche[];
};

export type FicheUtilisation = {
  id: string;
  module: "Paie";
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

const MODULE = "Paie";
const TOUS: RoleFiche[] = ["COLLABORATEUR", "MANAGER", "RH_ADMIN"];
const SALARIES: RoleFiche[] = ["COLLABORATEUR", "MANAGER"];
const ADMIN: RoleFiche[] = ["RH_ADMIN"];

/** Présentation générale du module. Ses étapes de visite portent sur des blocs présents dans tous les onglets. */
export const FICHE_MODULE: FicheUtilisation = {
  id: "paie",
  module: MODULE,
  onglet: null,
  rolesAutorises: TOUS,
  objectif: "Préparer la paie du mois, consulter ses bulletins, suivre la masse salariale et produire une DSN d'essai, dans le cadre d'une simulation pédagogique.",
  actionsPrincipales: [
    "Consulter et télécharger ses bulletins dans « Mes bulletins ».",
    "Préparer les variables du mois, puis valider la période dans « Préparation & Variables » (RH / Admin).",
    "Suivre les coûts et les exporter dans « Masse salariale » (RH / Admin).",
    "Générer une DSN en mode ESSAI dans « DSN » (RH / Admin).",
    "Lancer la « Visite guidée » en haut de la page pour découvrir ces écrans, étape par étape.",
  ],
  processEtapes: [
    "Les RH / Admin ouvrent la période du mois et complètent les variables, à la main ou depuis la GTA.",
    "Ils prévisualisent les bulletins, puis valident la période.",
    "Chaque salarié retrouve aussitôt son bulletin dans « Mes bulletins » et reçoit une notification.",
    "La masse salariale du mois est calculée, et la DSN d'essai peut être générée.",
  ],
  reglesCles: [
    "Simulation pédagogique (IDCC 1513) : les cotisations sont forfaitaires et non conformes à la législation. Les bulletins n'ont aucune valeur légale.",
    "La DSN est produite en mode ESSAI : elle n'est pas transmissible à Net-Entreprises.",
    "Les collaborateurs et les managers n'ouvrent que « Mes bulletins » ; les RH / Admin ouvrent les 4 onglets.",
    "Un manager ne voit pas les bulletins de son équipe.",
    "Les taux, montants et paliers se règlent dans « Paramétrage > Paie » (RH / Admin).",
  ],
  motsCles: ["paie", "salaire", "bulletin", "simulation pédagogique", "IDCC 1513", "cotisations forfaitaires", "rôles", "droits", "visite guidée"],
  visite: [
    {
      cible: "paie-mention",
      titre: "Une simulation pédagogique",
      texte: "Cette paie (IDCC 1513) sert à l'apprentissage : les cotisations sont forfaitaires et non conformes à la législation. Les bulletins n'ont aucune valeur légale.",
      roles: SALARIES,
    },
    {
      cible: "paie-mention",
      titre: "Une simulation pédagogique",
      texte: "Cette paie (IDCC 1513) sert à l'apprentissage : les cotisations sont forfaitaires et non conformes à la législation. La DSN reste en mode ESSAI, non transmissible à Net-Entreprises.",
      roles: ADMIN,
    },
    {
      cible: "paie-onglets",
      titre: "Les 4 onglets de la paie",
      texte: "Préparez et validez le mois, consultez les bulletins, suivez la masse salariale, puis générez la DSN d'essai. Les autres profils ne voient que « Mes bulletins ».",
      roles: ADMIN,
    },
  ],
};

/** Une fiche par onglet, dans l'ordre d'affichage. Clés : valeurs du paramètre `?onglet=`. */
export const FICHES_ONGLETS = {
  preparation: {
    id: "paie-preparation",
    module: MODULE,
    onglet: "Préparation & Variables",
    rolesAutorises: ADMIN,
    objectif: "Réunir les variables du mois de chaque salarié, contrôler les montants, puis valider la paie.",
    actionsPrincipales: [
      "Ouvrir la période d'un mois avec « Ouvrir la période ».",
      "Reprendre les heures sup et les absences non rémunérées validées avec « Importer depuis la GTA ».",
      "Saisir les heures sup et leur taux, une prime ponctuelle et son libellé, les jours d'absence non rémunérée, puis « Enregistrer ».",
      "Rechercher un salarié par nom ou matricule, ou filtrer par service.",
      "Calculer les montants sans rien enregistrer avec « Prévisualiser les bulletins ».",
      "Clôturer le mois avec « Calculer et valider la période ».",
    ],
    processEtapes: [
      "Choisissez le mois et l'année, puis cliquez sur « Ouvrir la période ».",
      "Cliquez sur « Importer depuis la GTA ».",
      "Complétez les primes et corrigez les variables si besoin, puis cliquez sur « Enregistrer ».",
      "Cliquez sur « Prévisualiser les bulletins » et vérifiez les montants, en particulier la colonne « À vérifier ».",
      "Cliquez sur « Calculer et valider la période », puis confirmez avec « Valider définitivement ».",
    ],
    reglesCles: [
      "La validation est irréversible : les variables, les réglages et les bulletins du mois sont figés.",
      "Les freelances et les contrats terminés avant le mois sont exclus.",
      "Les heures sup sont fermées aux salariés en forfait jours et aux stagiaires.",
      "L'import GTA ne modifie jamais les primes et conserve une saisie manuelle différente.",
      "La prime d'ancienneté se calcule en % du salaire de base, selon le palier atteint.",
      "Un salaire manquant dans un contrat empêche la validation.",
      "À la validation, chaque salarié encore présent reçoit une notification verte qui ouvre son bulletin. Elle n'indique aucun montant.",
      "Les modifications de variables et les validations sont inscrites au journal d'audit.",
    ],
    motsCles: ["période", "variables", "heures supplémentaires", "prime", "absence non rémunérée", "import GTA", "prévisualisation", "validation", "irréversible", "ancienneté", "forfait jours"],
    visite: [
      {
        cible: "paie-periodes",
        titre: "Choisir ou ouvrir un mois",
        texte: "Chaque mois de paie est une période. Un cadenas signale une période validée, en lecture seule. Pour commencer un mois, choisissez-le puis cliquez sur « Ouvrir la période ».",
      },
      {
        cible: "paie-import",
        titre: "Importer depuis la GTA",
        texte: "Tant que la période est en cours, « Importer depuis la GTA » reprend ici les heures sup et les absences non rémunérées déjà validées. Vos primes ne sont jamais modifiées.",
      },
      {
        cible: "paie-variables",
        titre: "Les variables du mois",
        texte: "Une ligne par salarié à payer : heures sup, prime ponctuelle et absences non rémunérées. Les heures sup sont fermées au forfait jours ; les freelances n'apparaissent pas.",
      },
      {
        cible: "paie-calcul",
        titre: "Prévisualiser, puis valider",
        texte: "« Prévisualiser les bulletins » n'enregistre rien. « Calculer et valider la période » est irréversible : tout est figé, et chaque salarié est prévenu que son bulletin est disponible.",
      },
    ],
  },
  bulletins: {
    id: "paie-bulletins",
    module: MODULE,
    onglet: "Mes bulletins",
    rolesAutorises: TOUS,
    objectif: "Retrouver ses bulletins de paie, mois par mois, les consulter et les télécharger.",
    actionsPrincipales: [
      "Voir le net à payer et le brut de chaque mois validé.",
      "Ouvrir le détail d'un bulletin avec « Voir ».",
      "Télécharger un bulletin avec « PDF ».",
      "RH / Admin : afficher les bulletins d'un salarié ou de tous, pour une période ou pour toutes.",
    ],
    processEtapes: [
      "Repérez le mois voulu dans la liste.",
      "Cliquez sur « Voir » pour lire le détail du calcul, ou sur « PDF » pour garder le document.",
    ],
    reglesCles: [
      "Un bulletin n'apparaît qu'une fois la période validée par les ressources humaines.",
      "Une notification, sans aucun montant, vous prévient dès que votre bulletin est disponible. Elle reste lisible dans « Mes échanges », onglet « Notification ».",
      "Chacun ne voit que ses propres bulletins ; seuls les RH / Admin voient ceux des autres.",
      "Chaque bulletin porte la mention de simulation pédagogique et n'a aucune valeur légale.",
    ],
    motsCles: ["bulletin", "fiche de paie", "net à payer", "brut", "PDF", "télécharger", "notification", "confidentialité"],
    visite: [
      {
        cible: "paie-bulletins-filtres",
        titre: "Les bulletins de tous les salariés",
        texte: "Vos bulletins s'affichent par défaut. Votre profil permet aussi de choisir un autre salarié, ou tous, et une période validée. Les autres profils ne voient que les leurs.",
        roles: ADMIN,
      },
      {
        cible: "paie-bulletins",
        titre: "Vos bulletins, mois par mois",
        texte: "Chaque bulletin arrive ici dès que la paie du mois est validée, avec le net à payer et le brut. Une notification vous prévient. Seuls vous et les RH / Admin pouvez le voir.",
      },
      {
        cible: "paie-bulletin-actions",
        titre: "Consulter ou télécharger",
        texte: "« Voir » ouvre le détail du calcul et « PDF » télécharge le document. Les deux rappellent qu'il s'agit d'une simulation pédagogique, sans valeur légale.",
      },
    ],
  },
  "masse-salariale": {
    id: "paie-masse-salariale",
    module: MODULE,
    onglet: "Masse salariale",
    rolesAutorises: ADMIN,
    objectif: "Suivre le coût de la paie validée, par mois ou par année, par service et par type de contrat.",
    actionsPrincipales: [
      "Choisir un mois validé, ou le cumul d'une année.",
      "Filtrer par service et par type de contrat, puis « Afficher ».",
      "Lire les 7 indicateurs : effectif payé, brut, cotisations salariales, cotisations patronales, net à payer, coût employeur et brut moyen.",
      "Comparer les services, les types de contrat et les mois.",
      "Télécharger les données avec « Exporter la masse salariale (CSV) ».",
    ],
    processEtapes: [
      "Choisissez la période validée et, si besoin, un service ou un type de contrat, puis cliquez sur « Afficher ».",
      "Lisez les indicateurs et les répartitions.",
      "Cliquez sur « Exporter la masse salariale (CSV) » : le fichier reprend les filtres affichés.",
    ],
    reglesCles: [
      "Seules les périodes validées sont prises en compte.",
      "Coût employeur : brut, cotisations patronales, part employeur des titres restaurant et indemnité de transport.",
      "Sur une année, un salarié qui a changé de service ou de contrat compte dans chacun, mais une seule fois dans le total.",
      "Le CSV est encodé en UTF-8, avec le point-virgule comme séparateur.",
    ],
    motsCles: ["masse salariale", "coût employeur", "effectif", "cotisations patronales", "répartition", "service", "contrat", "évolution", "export", "CSV"],
    visite: [
      {
        cible: "paie-masse-vide",
        titre: "Masse salariale",
        texte: "Les indicateurs, les répartitions et l'export CSV s'afficheront ici dès qu'une première période sera validée.",
      },
      {
        cible: "paie-masse-filtres",
        titre: "Choisir ce que vous analysez",
        texte: "Sélectionnez un mois validé ou le cumul d'une année, puis un service ou un type de contrat, et cliquez sur « Afficher ».",
      },
      {
        cible: "paie-masse-export",
        titre: "Exporter en CSV",
        texte: "Le fichier reprend les filtres affichés. Il s'ouvre directement dans un tableur.",
      },
      {
        cible: "paie-masse-indicateurs",
        titre: "Les 7 indicateurs",
        texte: "De l'effectif payé au coût employeur, tous les montants viennent des bulletins validés. Le brut moyen est comparé à la période précédente, si elle existe.",
      },
      {
        cible: "paie-masse-services",
        titre: "La répartition des coûts",
        texte: "Le coût employeur de chaque service et sa part du total. Plus bas, vous retrouvez la répartition par type de contrat et l'évolution mois par mois.",
      },
    ],
  },
  dsn: {
    id: "paie-dsn",
    module: MODULE,
    onglet: "DSN",
    rolesAutorises: ADMIN,
    objectif: "Contrôler les données d'une période validée et générer un fichier DSN simplifié, en mode ESSAI.",
    actionsPrincipales: [
      "Choisir une période validée et lire l'effectif, le total brut, le total des cotisations et l'échéance théorique.",
      "Choisir le type de déclaration : Normale, ou Annule et remplace.",
      "Lire les contrôles de cohérence.",
      "Créer le fichier avec « Générer la DSN (ESSAI) ».",
      "Télécharger un fichier déjà généré depuis l'historique, avec « Télécharger » ou « Télécharger en .txt ».",
    ],
    processEtapes: [
      "Choisissez la période validée, puis cliquez sur « Afficher ».",
      "Vérifiez le type de déclaration proposé et corrigez les contrôles en erreur.",
      "Cliquez sur « Générer la DSN (ESSAI) ».",
      "Téléchargez le fichier depuis « Historique des exports DSN ».",
    ],
    reglesCles: [
      "Mode ESSAI : simulation pédagogique, le fichier n'est pas transmissible à Net-Entreprises.",
      "Un contrôle en erreur bloque la création du fichier ; la tentative est inscrite à l'historique au statut Erreur.",
      "« Annule et remplace » est proposé dès qu'une DSN a déjà été générée pour la période ; sinon, c'est « Normale ».",
      "Le fichier .dsn est un texte brut, à ouvrir avec un éditeur de texte. La version .txt a le même contenu et s'ouvre d'un double-clic sous Windows.",
      "Le matricule remplace le numéro de sécurité sociale, qui n'est jamais repris dans le fichier. Un numéro absent du dossier donne une alerte, sans bloquer.",
      "Si les données d'un salarié ont changé depuis un export, son fichier n'est plus délivré : il faut générer une nouvelle DSN.",
      "Le contact déclarant et les codes se règlent dans « Paramétrage > Paie ».",
      "Chaque génération et chaque téléchargement sont inscrits au journal d'audit.",
    ],
    motsCles: ["DSN", "déclaration sociale nominative", "mode ESSAI", "Net-Entreprises", "contrôles", "normale", "annule et remplace", "historique", "échéance", "fichier texte", "txt"],
    visite: [
      {
        cible: "paie-dsn-vide",
        titre: "DSN en mode ESSAI",
        texte: "La DSN d'essai se construit à partir des bulletins définitifs : elle sera disponible dès qu'une première période sera validée. Elle n'est pas transmissible à Net-Entreprises.",
      },
      {
        cible: "paie-dsn-periode",
        titre: "La période à déclarer",
        texte: "Choisissez une période validée. Son effectif, ses totaux et l'échéance théorique s'affichent à côté.",
      },
      {
        cible: "paie-dsn-generer",
        titre: "Générer en mode ESSAI",
        texte: "Choisissez « Normale », ou « Annule et remplace » pour corriger une déclaration déjà générée, puis générez le fichier. C'est une simulation pédagogique, non transmissible à Net-Entreprises.",
      },
      {
        cible: "paie-dsn-controles",
        titre: "Les contrôles de cohérence",
        texte: "Chaque point est noté OK, ALERTE ou ERREUR. Une seule erreur suffit à bloquer la création du fichier.",
      },
      {
        cible: "paie-dsn-historique",
        titre: "L'historique des exports",
        texte: "Retrouvez ici chaque génération, ses contrôles et son fichier texte, en .dsn ou en .txt. Ces opérations sont inscrites au journal d'audit.",
      },
    ],
  },
} satisfies Record<string, FicheUtilisation>;

/** Page d'un bulletin, `/paie/bulletins/<id>` : décrite dans la visite par « Consulter ou télécharger ». */
export const FICHE_BULLETIN: FicheUtilisation = {
  id: "paie-bulletin-detail",
  module: MODULE,
  onglet: "Détail d'un bulletin",
  rolesAutorises: TOUS,
  objectif: "Lire le détail du calcul d'un bulletin validé, de la rémunération brute au net à payer et au coût employeur.",
  actionsPrincipales: ["Lire chaque ligne avec son calcul et son montant.", "Télécharger le document avec « Télécharger le PDF ».", "Revenir à la liste avec « Mes bulletins »."],
  processEtapes: [],
  reglesCles: [
    "La page ne s'ouvre que pour le salarié concerné et les RH / Admin.",
    "Un bulletin validé n'est plus modifiable.",
    "Simulation pédagogique (IDCC 1513) : document sans valeur légale.",
  ],
  motsCles: ["détail", "calcul", "cotisations", "mutuelle", "prévoyance", "titres restaurant", "transport", "net à payer", "PDF"],
  visite: [],
};

export type OngletVisite = keyof typeof FICHES_ONGLETS;
/** Étape placée dans son onglet, telle que jouée par `VisiteGuidee` ; null : bloc présent dans tous les onglets. */
export type EtapeParcours = Omit<EtapeVisite, "roles"> & { onglet: OngletVisite | null };

/**
 * Visite du profil connecté : `onglets` est la liste des onglets réellement affichés, calculée par le serveur selon les
 * droits. Aucune étape ne peut donc viser un onglet absent de la page.
 */
export function construireVisite(role: RoleFiche, onglets: readonly string[]): EtapeParcours[] {
  const etapes = (fiche: FicheUtilisation, onglet: OngletVisite | null): EtapeParcours[] =>
    fiche.visite.filter((e) => (e.roles ?? fiche.rolesAutorises).includes(role)).map(({ cible, titre, texte }) => ({ cible, titre, texte, onglet }));
  const ordre = Object.keys(FICHES_ONGLETS) as OngletVisite[];
  return [...etapes(FICHE_MODULE, null), ...ordre.filter((o) => onglets.includes(o)).flatMap((o) => etapes(FICHES_ONGLETS[o], o))];
}

/** Toutes les fiches du module, présentation générale en tête. */
export const FICHES_PAIE: FicheUtilisation[] = [FICHE_MODULE, ...Object.values(FICHES_ONGLETS), FICHE_BULLETIN];
