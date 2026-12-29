/**
 * Fiches d'utilisation du module Vue globale : textes de la visite guidée (`visite`) et base de l'assistant du SIRH.
 * Texte seul, sans import ni donnée personnelle. Miroir lisible : docs/FICHES_UTILISATION_VUE_GLOBALE.md, à tenir à jour avec ce fichier.
 */

export type RoleFiche = "COLLABORATEUR" | "MANAGER" | "RH_ADMIN";

/** Onglets du module, dans l'ordre ; la visite les ouvre tour à tour. */
export const ADRESSES = { import: "/vue-globale", export: "/vue-globale?onglet=export", recapitulatif: "/vue-globale?onglet=recapitulatif", tableau: "/vue-globale?onglet=tableau" } as const;
export type EcranVisite = keyof typeof ADRESSES;

export type EtapeVisite = {
  /** Valeur de l'attribut `data-tour` du bloc mis en surbrillance. */
  cible: string;
  titre: string;
  texte: string;
};

export type FicheUtilisation = {
  id: string;
  module: "Vue globale";
  /** Nom de l'onglet, ou null pour la présentation générale du module. */
  onglet: string | null;
  /** Onglet qui porte les étapes ; null : bloc présent sur tous les onglets. */
  ecran: EcranVisite | null;
  rolesAutorises: RoleFiche[];
  /** Services qui y accèdent aussi, quel que soit le profil, comme dans `menu.ts`. */
  services: string[];
  /** Ouverte aussi aux directeurs, c'est-à-dire aux managers du service Direction, et aux managers ayant au moins un subordonné direct (`lireAccesVueGlobale`). */
  directeurs: boolean;
  equipe: boolean;
  objectif: string;
  actionsPrincipales: string[];
  processEtapes: string[];
  reglesCles: string[];
  motsCles: string[];
  /** Étapes de la visite guidée, dans l'ordre. */
  visite: EtapeVisite[];
};

const RH = { module: "Vue globale" as const, rolesAutorises: ["RH_ADMIN"] as RoleFiche[], services: ["RH"], directeurs: false, equipe: false };
const RH_ET_DIRECTEURS = { ...RH, directeurs: true };
/** Fiches propres aux managers, limités à leur équipe directe. */
const EQUIPE = { module: "Vue globale" as const, rolesAutorises: [] as RoleFiche[], services: [], directeurs: false, equipe: true };

const FICHE_MODULE: FicheUtilisation = {
  ...RH_ET_DIRECTEURS,
  equipe: true,
  id: "vue-globale-module",
  onglet: null,
  ecran: null,
  objectif: "Réunir les statistiques et les exports : variables du mois et indicateurs RH, ainsi que la mise à jour en masse des fiches salariés pour les RH.",
  actionsPrincipales: [
    "Ouvrir « Import en masse », « Export de données », « Récapitulatif mensuel » ou « Tableau de bord » avec les onglets en haut de la page.",
    "Lancer la « Visite guidée » en haut de la page pour découvrir vos onglets, étape par étape.",
  ],
  processEtapes: [],
  reglesCles: [
    "Le service RH et les RH / Admin ont tous les onglets, pour toute l'entreprise. Les directeurs suivent les indicateurs de toute l'entreprise.",
    "Un manager qui a au moins un subordonné direct en poste ouvre aussi la page : ses variables du mois, ses indicateurs et ses exports se limitent à son équipe directe.",
    "La mise à jour en masse et l'extraction des fiches salariés sont fermées aux managers et aux directeurs.",
    "Le traitement des demandes, le planning et les soldes restent dans la GTA.",
    "L'onglet ouvert reste dans l'adresse : il est conservé quand on recharge la page.",
  ],
  motsCles: ["vue globale", "import", "export", "récapitulatif mensuel", "tableau de bord", "visite guidée"],
  visite: [
    {
      cible: "vue-globale-onglets",
      titre: "Les 4 onglets de la vue globale",
      texte: "« Import en masse » met à jour les fiches salariés, « Export de données » les extrait dans Excel, « Récapitulatif mensuel » prépare les variables du mois et « Tableau de bord » suit les chiffres clés par thème. Un manager n'a que les deux derniers, pour son équipe directe.",
    },
  ],
};

const FICHE_IMPORT: FicheUtilisation = {
  ...RH,
  id: "vue-globale-import",
  onglet: "Import en masse",
  ecran: "import",
  objectif: "Mettre à jour les fiches de plusieurs salariés à la fois, avec un fichier Excel.",
  actionsPrincipales: [
    "Cocher les informations à mettre à jour.",
    "Obtenir le fichier à remplir avec « Télécharger la matrice ».",
    "Contrôler le fichier rempli avec « Choisir le fichier ».",
    "Écrire les lignes valides avec « Enregistrer les modifications valides ».",
    "Récupérer les lignes à corriger avec « Télécharger les lignes en erreur (.xlsx) ».",
  ],
  processEtapes: [
    "Cochez les informations à mettre à jour, puis cliquez sur « Télécharger la matrice ».",
    "Remplissez une ligne par salarié, avec son matricule. Laissez vide toute cellule à ne pas modifier.",
    "Cliquez sur « Choisir le fichier » : chaque ligne est classée valide, inchangée ou en erreur, sans rien écrire.",
    "Cliquez sur « Enregistrer les modifications valides », puis lisez le bilan.",
    "Pour corriger les lignes rejetées d'un import : cliquez sur « Télécharger les lignes en erreur (.xlsx) », corrigez-les d'après la colonne « Erreur_a_corriger », puis cliquez sur « Importer un fichier corrigé ».",
  ],
  reglesCles: [
    "L'import met à jour des salariés existants : il n'en crée pas.",
    "Les lignes en erreur n'empêchent pas l'import des lignes valides.",
    "Le matricule est toujours dans la matrice. Seules les colonnes présentes dans le fichier sont contrôlées et modifiées ; une cellule vide ne change rien.",
    "« Sortie » enregistre un départ à la date indiquée, avec le motif Licenciement et les mêmes effets que le module « Parcours », onglet « Sortie » : date de fin du contrat, « Préavis en cours » dans la GTA, certificat de travail, journal d'audit. Une ligne est rejetée si une sortie est déjà enregistrée ou effectuée.",
    "L'IBAN et le numéro de sécurité sociale importés sont chiffrés et restent masqués à l'écran.",
    "L'icône « i » à côté de chaque information affiche sa description et le format attendu.",
    "La liste « Catégories », près de la clé obligatoire, choisit les catégories affichées. Une information cochée puis masquée reste dans le fichier ; « Tout sélectionner » et « Tout désélectionner » n'agissent que sur les catégories affichées.",
  ],
  motsCles: ["import", "import en masse", "Excel", "xlsx", "matrice", "masse", "fiches salariés", "mise à jour collective", "lignes en erreur", "sorties en masse"],
  visite: [
    {
      cible: "vue-globale-import-colonnes",
      titre: "Choisir les colonnes",
      texte: "Rien n'est coché au départ, sauf le matricule, toujours inclus : il identifie le salarié. Cochez les informations à mettre à jour. L'icône « i » indique le format attendu.",
    },
    {
      cible: "vue-globale-import-matrice",
      titre: "Télécharger la matrice",
      texte: "Ce fichier Excel vierge contient les colonnes cochées et une notice. Remplissez une ligne par salarié, et laissez vide toute cellule à ne pas modifier.",
    },
    {
      cible: "vue-globale-import-controle",
      titre: "Importer et contrôler",
      texte: "Le fichier rempli est d'abord contrôlé, sans rien écrire : chaque ligne est classée valide, inchangée ou en erreur.",
    },
    {
      cible: "vue-globale-import-enregistrer",
      titre: "Enregistrer les lignes valides",
      texte: "Seules les lignes valides sont écrites. Les lignes en erreur se téléchargent ensuite dans un fichier à corriger, puis à réimporter.",
    },
  ],
};

const FICHE_EXPORT: FicheUtilisation = {
  ...RH,
  id: "vue-globale-export",
  onglet: "Export de données",
  ecran: "export",
  objectif: "Extraire dans un fichier Excel les informations choisies, pour les salariés choisis ou ceux d'une période.",
  actionsPrincipales: [
    "Cocher les informations à inclure dans le fichier.",
    "Choisir une date de début et une date de fin pour exporter les salariés de cette période, ou ajouter des salariés précis dans le panneau de droite.",
    "Télécharger le fichier .xlsx avec « Exporter ».",
  ],
  processEtapes: [
    "Pour exporter des données salariés : cochez les informations, choisissez les dates de début et de fin (ou ajoutez des salariés précis), puis cliquez sur « Exporter ».",
  ],
  reglesCles: [
    "Un export contenant l'IBAN ou le numéro de sécurité sociale les affiche en clair dans le fichier : il est inscrit au journal d'audit.",
    "Un salarié déjà parti se retrouve par la recherche, avec la mention « Non présent ». « Ajouter tous les salariés présents dans l'entreprise » ne l'ajoute pas.",
    "« Identité » est obligatoire et ne se décoche pas : le fichier contient toujours les colonnes Matricule, Nom et Prénom.",
    "Sans salarié ajouté, l'export contient les salariés sous contrat au moins un jour entre la date de début et la date de fin, à condition que toutes les informations cochées soient renseignées. Avec des salariés ajoutés, tous ceux-là sont exportés, même si une information est vide, quelles que soient les dates.",
    "Avec « Sortie » cochée et sans salarié ajouté, seuls les salariés dont la date de sortie tombe dans la période sont exportés.",
    "Une date de fin antérieure à la date de début ramène celle-ci à la même date. Les dates choisissent les salariés, pas la date des informations : le fichier donne toujours les données actuelles.",
    "Les colonnes proposées sont les mêmes que dans « Import en masse ». « Sortie » en donne deux : « Date de sortie » et « Motif de sortie ».",
    "« Motif de sortie » reste vide pour un départ saisi directement dans le contrat. Le terme à venir d'un CDD, d'une alternance ou d'un stage n'est pas une sortie : il figure dans « Date de fin ».",
  ],
  motsCles: ["export", "export de données", "extraction", "Excel", "xlsx", "fiches salariés", "liste des salariés", "motif de sortie"],
  visite: [
    {
      cible: "vue-globale-export-colonnes",
      titre: "Les informations à exporter",
      texte: "« Identité » est toujours incluse : elle donne le matricule, le nom et le prénom. Cochez les autres colonnes du fichier. Si vous ajoutez l'IBAN ou le numéro de sécurité sociale, ils y figurent en clair : un avertissement s'affiche, et l'export est inscrit au journal d'audit.",
    },
    {
      cible: "vue-globale-export-periode",
      titre: "La période",
      texte: "Un mois, une année ou toute autre période. Sans salarié choisi, l'export contient les salariés présents entre ces deux dates et dont les informations cochées sont renseignées.",
    },
    {
      cible: "vue-globale-export-salaries",
      titre: "Les salariés à exporter",
      texte: "Facultatif : recherchez un salarié par matricule, nom ou prénom pour n'exporter que lui. Sans choix, le fichier suit les dates et les informations cochées.",
    },
    {
      cible: "vue-globale-export-fichier",
      titre: "Télécharger le fichier",
      texte: "Le bouton « Exporter » s'active dès qu'une information est cochée, en plus de l'identité.",
    },
  ],
};

/** Règles de calcul du récapitulatif, les mêmes pour toute l'entreprise et pour une équipe. */
const REGLES_VARIABLES = [
  "Seules les demandes validées comptent, en jours ouvrés, coupées aux bornes du mois.",
  "Tous les salariés sous contrat au moins un jour du mois sont inclus, même partis depuis. La fin de contrat est rappelée sous le nom, et rien ne compte après cette date. Les freelances sont exclus.",
  "« Total abs. » additionne tous les motifs d'absence, même ceux dont la colonne n'est pas cochée, hors télétravail.",
  "Les heures supplémentaires sont rattachées au mois de leur date et réparties par taux, semaine par semaine.",
];
const REGLES_EXPORT_VARIABLES = [
  "Le titre du tableau et les fichiers portent toujours sur le mois choisi : pendant le calcul d'un autre mois, le tableau et les exports sont masqués.",
  "Le CSV ne contient que l'en-tête et une ligne par salarié ; l'Excel et le PDF ajoutent le total, le mois et les choix faits.",
  "Chaque export est inscrit au journal d'audit ; il est refusé si cette trace échoue.",
  "Un solde se corrige dans la GTA, pas ici.",
];
const ACTIONS_VARIABLES = [
  "Choisir le mois avec les flèches ou le calendrier.",
  "Cocher les services et les colonnes à inclure, ou utiliser « Tout sélectionner » et « Tout désélectionner ».",
  "Cliquer sur « Excel », « CSV » ou « PDF » pour exporter les cases cochées.",
  "Copier l'adresse de la page pour retrouver le même mois et les mêmes cases.",
];
const VISITE_VARIABLES: EtapeVisite[] = [
  {
    cible: "vue-globale-recapitulatif-choix",
    titre: "Choisir le contenu",
    texte: "Le mois, les services et les colonnes. Seules les cases cochées figurent dans le tableau et dans les fichiers.",
  },
  {
    cible: "vue-globale-recapitulatif-exports",
    titre: "Exporter les variables",
    texte: "Excel, CSV ou PDF : le fichier reprend le mois et les cases cochées. Chaque export est inscrit au journal d'audit.",
  },
  {
    cible: "vue-globale-recapitulatif-tableau",
    titre: "Lire le tableau",
    texte: "Une ligne par salarié sous contrat pendant le mois, y compris ceux partis depuis, et le total en bas.",
  },
];

const FICHE_RECAPITULATIF: FicheUtilisation = {
  ...RH,
  id: "vue-globale-recapitulatif",
  onglet: "Récapitulatif mensuel",
  ecran: "recapitulatif",
  objectif: "Préparer les variables du mois de toute l'entreprise, prêtes à transmettre au prestataire de paie.",
  actionsPrincipales: ACTIONS_VARIABLES,
  processEtapes: [
    "Pour exporter les variables du mois de toute l'entreprise : choisissez le mois, cochez les services et les colonnes, puis cliquez sur « Excel », « CSV » ou « PDF ».",
  ],
  reglesCles: [
    "Accès : le service RH et les RH / Admin voient toute l'entreprise ; un manager n'y voit que son équipe directe.",
    ...REGLES_VARIABLES,
    "Les seuils et les taux de majoration viennent de « Paramétrage > GTA > Majorations heures sup ». Le seuil se lit dans l'intitulé de la tranche (« De la 36e à la 43e heure ») ; s'il est illisible, un message s'affiche et seul le total des heures est donné.",
    ...REGLES_EXPORT_VARIABLES,
  ],
  motsCles: ["récapitulatif mensuel", "variables", "prestataire", "export mensuel", "heures supplémentaires", "majoration", "absences du mois", "Excel", "CSV", "PDF"],
  visite: VISITE_VARIABLES,
};

const FICHE_RECAPITULATIF_EQUIPE: FicheUtilisation = {
  ...EQUIPE,
  id: "vue-globale-recapitulatif-equipe",
  onglet: "Récapitulatif mensuel",
  ecran: "recapitulatif",
  objectif: "Contrôler et exporter les variables du mois de votre équipe directe.",
  actionsPrincipales: ACTIONS_VARIABLES,
  processEtapes: [
    "Pour exporter les variables du mois de votre équipe : choisissez le mois, cochez les services et les colonnes, puis cliquez sur « Excel », « CSV » ou « PDF ».",
  ],
  reglesCles: [
    "Seuls vos subordonnés directs sont affichés et exportés, quel que soit le choix fait à l'écran ou dans l'adresse.",
    ...REGLES_VARIABLES,
    ...REGLES_EXPORT_VARIABLES,
  ],
  motsCles: ["récapitulatif mensuel", "variables", "mon équipe", "export mensuel", "heures supplémentaires", "absences du mois", "Excel", "CSV", "PDF"],
  visite: [
    {
      cible: "vue-globale-onglets",
      titre: "Vos 2 onglets de la vue globale",
      texte: "« Récapitulatif mensuel » prépare les variables du mois de votre équipe directe et « Tableau de bord » suit les chiffres clés. Les demandes se traitent dans la GTA.",
    },
    ...VISITE_VARIABLES,
  ],
};

const FICHE_TABLEAU: FicheUtilisation = {
  ...RH_ET_DIRECTEURS,
  id: "vue-globale-tableau",
  onglet: "Tableau de bord",
  ecran: "tableau",
  objectif: "Suivre les chiffres clés de l'entreprise par thème (effectifs, temps et absences, recrutement, formation, entretiens), puis analyser les effectifs en graphiques.",
  actionsPrincipales: [
    "Filtrer par service, contrat, classification ou site. « Au » fixe la date observée, « Du » le départ des évolutions.",
    "Revenir à la vue complète avec « Effacer les filtres ».",
    "Choisir les catégories affichées dans « Choisir les indicateurs », puis cocher leurs indicateurs.",
    "Ouvrir le module d'origine d'un thème avec le lien placé à droite de son titre.",
    "Dans « Analyse des effectifs », choisir l'indicateur dans la liste, puis le type de graphique.",
    "Copier l'adresse de la page pour partager la même vue avec un collègue qui y a accès.",
    "Cliquer sur « Excel », « CSV » ou « PDF » pour exporter la vue affichée.",
  ],
  processEtapes: [
    "Pour choisir les indicateurs du tableau de bord : dans « Choisir les indicateurs », choisissez les catégories avec la liste, puis cochez les indicateurs à afficher.",
    "Pour exporter le tableau de bord : choisissez l'indicateur, le graphique et les filtres, puis cliquez sur « Excel », « CSV » ou « PDF ».",
  ],
  reglesCles: [
    "5 thèmes : effectifs, temps et absences, recrutement, formation et entretiens. Les catégories affichées et les indicateurs cochés restent dans l'adresse de la page.",
    "Une catégorie retirée de la liste est masquée avec ses chiffres, et ses indicateurs restent cochés. « Analyse des effectifs » et ses exports s'affichent avec la catégorie « Effectifs ».",
    "Les effectifs suivent tous les filtres. Les autres thèmes couvrent toute l'entreprise, quels que soient le service, le contrat, la classification et le site choisis.",
    "Les absences et le recrutement suivent les dates « Du » et « Au ». La formation porte sur l'année civile de la date « Au ». Les postes ouverts et les entretiens donnent la situation du jour.",
    "Les absences sont les demandes validées, en jours ouvrés, hors freelances. Le télétravail est compté à part.",
    "Le délai moyen de recrutement va de la demande au recrutement finalisé. Le budget de formation consommé comprend les formations planifiées, en cours et terminées.",
    "Les entretiens se limitent à l'avancement des campagnes ouvertes : aucune note ni évaluation n'apparaît.",
    "« Analyse des effectifs » propose 6 indicateurs : effectif par type de contrat, pyramide des âges, répartition par service, ancienneté moyenne, taux de précaires et nombre de sorties.",
    "Accès : les RH et les directeurs voient toute l'entreprise. Un manager d'un autre service n'y voit que son équipe directe, sans la pyramide des âges ni les thèmes recrutement, formation et entretiens.",
    "Aucun salaire ni nom de salarié n'apparaît dans le tableau de bord.",
    "Les filtres restent dans l'adresse : ils sont conservés quand on recharge la page, et les exports les reprennent.",
    "Le taux de précaires compte les CDD, les stages et les alternances, rapportés à l'effectif total.",
    "« Nombre de sorties » compte les départs effectifs de la période, de « Du » à « Au », selon le type du dernier contrat. Un contrat suivi d'un autre dès le lendemain n'est pas une sortie.",
    "La pyramide des âges oppose cadres et non-cadres, par tranches de 5 ans.",
    "Dans le fichier Excel, le graphique est lié au tableau : modifier une valeur le met à jour.",
    "Le PDF contient l'image du graphique affiché ; le CSV ne contient que les données.",
    "Les exports reprennent l'analyse des effectifs, pas les chiffres des autres thèmes.",
    "Chaque export est inscrit au journal d'audit.",
  ],
  motsCles: ["tableau de bord", "indicateurs", "KPI", "thèmes", "jours d'absence", "postes ouverts", "délai de recrutement", "taux de réalisation", "avancement des campagnes", "effectif", "pyramide des âges", "ancienneté", "précaires", "nombre de sorties", "graphique", "statistiques", "PDF", "CSV"],
  visite: [
    {
      cible: "vue-globale-tableau-filtres",
      titre: "Filtrer",
      texte: "Limitez les effectifs à un service, un contrat, une classification ou un site. « Au » fixe la date observée, « Du » le départ des évolutions.",
    },
    {
      cible: "vue-globale-tableau-kpis",
      titre: "Choisir les indicateurs",
      texte: "La liste à droite choisit les catégories affichées ; cochez ensuite leurs indicateurs. Votre choix reste dans l'adresse de la page.",
    },
    {
      cible: "vue-globale-tableau-themes",
      titre: "Lire les thèmes",
      texte: "Effectifs, temps et absences, recrutement, formation et entretiens. La mention à côté du titre dit ce que couvrent les chiffres ; le lien à droite ouvre le module d'origine.",
    },
    {
      cible: "vue-globale-tableau-indicateur",
      titre: "Analyser les effectifs",
      texte: "Effectif, pyramide des âges, répartition par service, ancienneté, taux de précaires ou nombre de sorties. Les types de graphique proposés dépendent de l'indicateur.",
    },
    {
      cible: "vue-globale-tableau-chiffres",
      titre: "Les chiffres de l'analyse",
      texte: "Ils résument l'indicateur choisi et suivent les filtres. Aucun salaire ni nom de salarié n'apparaît ici.",
    },
    {
      cible: "vue-globale-tableau-exports",
      titre: "Exporter la vue",
      texte: "Excel, CSV ou PDF : le fichier reprend l'analyse des effectifs et les filtres affichés. Chaque export est inscrit au journal d'audit.",
    },
    {
      cible: "vue-globale-tableau-graphique",
      titre: "Lire le graphique",
      texte: "Survolez le graphique pour lire chaque valeur. Les mêmes données sont détaillées dans le tableau, en dessous.",
    },
  ],
};

const FICHE_TABLEAU_EQUIPE: FicheUtilisation = {
  ...EQUIPE,
  id: "vue-globale-tableau-equipe",
  onglet: "Tableau de bord",
  ecran: "tableau",
  objectif: "Suivre les effectifs, les absences et le télétravail de votre équipe directe, puis analyser ses effectifs en graphiques.",
  actionsPrincipales: [
    "Filtrer par service, contrat, classification ou site. « Au » fixe la date observée, « Du » le départ des évolutions.",
    "Revenir à la vue complète avec « Effacer les filtres ».",
    "Choisir les catégories affichées dans « Choisir les indicateurs », puis cocher leurs indicateurs.",
    "Dans « Analyse des effectifs », choisir l'indicateur dans la liste, puis le type de graphique.",
    "Cliquer sur « Excel », « CSV » ou « PDF » pour exporter la vue affichée.",
  ],
  processEtapes: [
    "Pour choisir les indicateurs de votre équipe : dans « Choisir les indicateurs », choisissez les catégories avec la liste, puis cochez les indicateurs à afficher.",
    "Pour exporter le tableau de bord de votre équipe : choisissez l'indicateur, le graphique et les filtres, puis cliquez sur « Excel », « CSV » ou « PDF ».",
  ],
  reglesCles: [
    "Tous les chiffres et tous les exports se limitent à vos subordonnés directs.",
    "2 thèmes : effectifs, temps et absences. Les effectifs suivent tous les filtres ; les absences suivent seulement les dates « Du » et « Au ».",
    "Une catégorie retirée de la liste est masquée avec ses chiffres. « Analyse des effectifs » et ses exports s'affichent avec la catégorie « Effectifs ».",
    "Les absences sont les demandes validées, en jours ouvrés, hors freelances. Le télétravail est compté à part.",
    "« Analyse des effectifs » propose 5 indicateurs : effectif par type de contrat, répartition par service, ancienneté moyenne, taux de précaires et nombre de sorties.",
    "L'âge, le salaire et le nom des salariés n'apparaissent pas dans le tableau de bord.",
    "Les exports reprennent l'analyse des effectifs, pas les chiffres des thèmes. Chacun est inscrit au journal d'audit.",
  ],
  motsCles: ["tableau de bord", "indicateurs", "KPI", "mon équipe", "jours d'absence", "télétravail", "effectif", "ancienneté", "précaires", "nombre de sorties", "graphique", "statistiques", "PDF", "CSV"],
  visite: [
    {
      cible: "vue-globale-tableau-filtres",
      titre: "Filtrer",
      texte: "Limitez les effectifs de votre équipe à un service, un contrat, une classification ou un site. « Au » fixe la date observée, « Du » le départ des évolutions.",
    },
    {
      cible: "vue-globale-tableau-kpis",
      titre: "Choisir les indicateurs",
      texte: "La liste à droite choisit les catégories affichées ; cochez ensuite leurs indicateurs. Votre choix reste dans l'adresse de la page.",
    },
    {
      cible: "vue-globale-tableau-themes",
      titre: "Lire les thèmes",
      texte: "Effectifs, temps et absences de votre équipe directe. Le lien à droite ouvre la GTA.",
    },
    {
      cible: "vue-globale-tableau-indicateur",
      titre: "Analyser les effectifs",
      texte: "Effectif, répartition par service, ancienneté, taux de précaires ou nombre de sorties. Les types de graphique proposés dépendent de l'indicateur.",
    },
    {
      cible: "vue-globale-tableau-exports",
      titre: "Exporter la vue",
      texte: "Excel, CSV ou PDF : le fichier reprend l'analyse de votre équipe et les filtres affichés. Chaque export est inscrit au journal d'audit.",
    },
  ],
};

/** Toutes les fiches du module, présentation générale en tête. */
export const FICHES_VUE_GLOBALE: FicheUtilisation[] = [FICHE_MODULE, FICHE_IMPORT, FICHE_EXPORT, FICHE_RECAPITULATIF, FICHE_RECAPITULATIF_EQUIPE, FICHE_TABLEAU, FICHE_TABLEAU_EQUIPE];

/** Étape placée sur son onglet, telle que jouée par `VisiteGuidee` ; null : bloc présent sur tous les onglets. */
export type EtapeParcours = EtapeVisite & { ecran: EcranVisite | null };

/**
 * Visite du compte. `complet` : les 4 onglets (RH) ; sinon le récapitulatif de l'équipe directe s'il est ouvert, et le tableau de bord de
 * toute l'entreprise (directeurs) ou de l'équipe.
 */
export const construireVisite = ({ complet, recapitulatif, tableauEntreprise }: { complet: boolean; recapitulatif: boolean; tableauEntreprise: boolean }): EtapeParcours[] =>
  (complet
    ? [FICHE_MODULE, FICHE_IMPORT, FICHE_EXPORT, FICHE_RECAPITULATIF, FICHE_TABLEAU]
    : [...(recapitulatif ? [FICHE_RECAPITULATIF_EQUIPE] : []), tableauEntreprise ? FICHE_TABLEAU : FICHE_TABLEAU_EQUIPE]
  ).flatMap((f) => f.visite.map((e) => ({ ...e, ecran: f.ecran })));
