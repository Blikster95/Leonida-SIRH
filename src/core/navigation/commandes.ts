import {
  BarChart3,
  LogOut,
  Sprout,
  UserCheck,
  UserPlus,
  Bell,
  BookOpen,
  BookOpenCheck,
  Briefcase,
  BookUser,
  Building2,
  CalendarCheck2,
  CalendarClock,
  CalendarPlus,
  CalendarRange,
  ChartColumn,
  CircleHelp,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FileDown,
  FileUp,
  FileUser,
  FileText,
  FolderOpen,
  Gauge,
  Gift,
  Grid3x3,
  History,
  House,
  Inbox,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Lightbulb,
  ListChecks,
  Mail,
  Megaphone,
  MessageCircleQuestionMark,
  Network,
  Radar,
  Route,
  Settings2,
  ShieldCheck,
  SquarePen,
  SunMoon,
  TableProperties,
  Target,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/core/auth/session";
import { ANNUAIRE, MON_DOSSIER, modulesPour, ROLES_ANNUAIRE } from "./menu";
import type { Theme } from "./theme";

/*
 * Commandes de la palette (Ctrl + K) : tout vient du menu (`modulesPour`) et des listes ci-dessous, filtrés par rôle, service et,
 * pour les modules qui calculent leurs droits en base, par `DroitModule`. Confort d'affichage uniquement : chaque page revérifie
 * les droits côté serveur.
 */

/**
 * Droits propres à la Formation et au Recrutement (équipes, managers de fait, lecture du budget), calculés par ces modules et
 * transmis par `src/workflows/droits-recherche.ts`. Un droit absent masque la page : jamais de lien qui renverrait à l'accueil.
 */
export type DroitModule =
  | `formation:${"manager" | "gestion" | "parametrage" | "budget"}`
  | `recrutement:${"equipe" | "manager" | "managerPoste"}`;

export type Groupe = "Actions rapides" | "Navigation";
export type Commande = {
  id: string;
  groupe: Groupe;
  libelle: string;
  /** Espace auquel appartient la commande, affiché à droite. */
  espace: string;
  motsCles: string;
  icone: LucideIcon;
  /** Page principale du profil (`PRINCIPALES`), action rapide ou module : première à pertinence égale. */
  principale: boolean;
  /** Entrée portant le nom d'un module dont les vues sont aussi proposées : trouvée par ce nom seulement. */
  titreModule?: true;
  action: { href: string } | "theme" | "visite" | "assistant";
};

/** `espace` : remplace le nom du module affiché à droite. */
type Vue = { libelle: string; href: string; icone: LucideIcon; motsCles: string; espace?: string; roles?: Role[]; /** Services qui y accèdent aussi, quel que soit le rôle (avec `roles`). */ services?: string[]; /** Ouverte aussi à un manager d'équipe (avec `roles`). */ equipe?: true; /** Au moins un de ces droits. */ droits?: DroitModule[] };

const ENCADRANTS: Role[] = ["MANAGER", "RH_ADMIN"];
const ADMIN: Role[] = ["RH_ADMIN"];
const MANAGER = "GTA · Espace Manager";
const EXPERT = "GTA · Espace Expert";

/**
 * Pages principales par rôle, premières à pertinence égale ; celles que le profil n'a pas sont ignorées. Les `MAX_PRINCIPALES`
 * premières s'affichent à l'ouverture, avant toute saisie.
 */
const MAX_PRINCIPALES = 7;
const PRINCIPALES: Record<Role, string[]> = {
  COLLABORATEUR: [
    "/accueil",
    "/gta",
    "/administration/mon-dossier",
    "/communication/tickets", // Service RH seulement.
    "/entretiens?onglet=mes-entretiens",
    "/mes-echanges",
    "/gta?onglet=infos",
    "/recrutement?onglet=offres",
  ],
  MANAGER: ["/accueil", "/gta", "/gta?onglet=manager", "/gta?onglet=manager&vue=planning", "/entretiens?onglet=equipe", "/recrutement", "/mes-echanges", "/vue-globale?onglet=recapitulatif"],
  RH_ADMIN: [
    "/gta",
    "/gta?onglet=expert",
    "/gta?onglet=expert&vue=variables",
    "/communication/tickets",
    "/entretiens?onglet=campagnes",
    "/vue-globale",
    "/vue-globale?onglet=recapitulatif",
    "/parametrage?onglet=entreprise",
    "/gta?onglet=manager",
    "/gta?onglet=manager&vue=planning",
  ],
};

/** Mots-clés des onglets de `menu.ts`, par adresse. */
const MOTS_ONGLETS: Record<string, string> = {
  "/administration/dossiers-personnels": "salarié fiche coordonnées nir iban rib",
  "/administration/contrats": "salarié cdi cdd avenant période date de fin de contrat sortie départ démission licenciement rupture conventionnelle retraite",
  "/administration/evenements": "salarié absence arrêt maladie correction",
  "/administration/protection-sociale": "salarié mutuelle prévoyance santé",
};

/** Pages hors modules : ouvertes à tous les profils, sauf `roles`. */
const SOCLE: (Vue & { espace: string })[] = [
  { libelle: "Accueil", espace: "SIRH", href: "/accueil", icone: House, motsCles: "tableau de bord raccourcis espaces" },
  { libelle: "Mon dossier", espace: "Mon profil", href: MON_DOSSIER, icone: UserRound, motsCles: "coordonnées adresse informations personnelles mon équipe organigramme" },
  { libelle: "Mes documents", espace: "Mon profil", href: `${MON_DOSSIER}?onglet=documents`, icone: FolderOpen, motsCles: "justificatif pièce dépôt certificat de travail" },
  { libelle: "Mon espace", espace: "Mon profil", href: `${MON_DOSSIER}?onglet=espace`, icone: Sprout, motsCles: "checklist intégration arrivée matériel badge pc accès souris casque epi journée d'intégration" },
  { libelle: "Entretiens de période d'essai", espace: "Mon équipe", href: "/parcours/entretiens", icone: CalendarCheck2, motsCles: "valider entretien mi-parcours fin d'essai renouvellement manager intégration", roles: [], equipe: true },
  { libelle: "Annuaire", espace: "SIRH", href: ANNUAIRE, icone: BookUser, motsCles: "salarié collaborateur collègue recherche fiche", roles: ROLES_ANNUAIRE },
  { libelle: "Boîte de réception", espace: "Mes échanges", href: "/mes-echanges", icone: Mail, motsCles: "messagerie mail message collègue" },
  { libelle: "Notifications", espace: "Mes échanges", href: "/mes-echanges?vue=notifications", icone: Bell, motsCles: "alertes pastilles" },
  { libelle: "Mes tickets", espace: "Mes échanges", href: "/mes-echanges/tickets", icone: LifeBuoy, motsCles: "question libre rh service aide support nouveau ticket autre demande" },
];

/**
 * Vues internes des modules, par identifiant de `menu.ts`. Elles remplacent l'entrée unique du module ; un module absent
 * de cette liste garde son entrée de menu. `roles` absent : tous ceux qui voient le module. Une seule entrée par écran :
 * les rubriques voisines se trouvent par leurs mots-clés.
 */
const VUES: Record<string, Vue[]> = {
  communication: [
    { libelle: "Suivi ticket", href: "/communication/tickets", icone: LifeBuoy, motsCles: "questions salariés réponse demandes rh" },
    { libelle: "Suivi document", href: "/communication/documents", icone: FileCheck2, motsCles: "justificatifs validation dépôts rechercher salarié relancer expiration" },
    { libelle: "Demandes de documents", href: "/communication/documents?demandes=attente", icone: Inbox, motsCles: "justificatifs demander relancer en attente suivi" },
  ],
  "vue-globale": [
    { libelle: "Import en masse", href: "/vue-globale", icone: FileUp, motsCles: "excel xlsx matrice salariés sorties en masse", roles: ADMIN, services: ["RH"] },
    { libelle: "Export de données", href: "/vue-globale?onglet=export", icone: FileDown, motsCles: "excel pdf extraction salariés motif de sortie", roles: ADMIN, services: ["RH"] },
    { libelle: "Récapitulatif mensuel", href: "/vue-globale?onglet=recapitulatif", icone: TableProperties, motsCles: "variables export excel csv pdf heures supplémentaires hs majoration absences du mois mon équipe entreprise", roles: ADMIN, services: ["RH"], equipe: true },
    { libelle: "Tableau de bord RH", href: "/vue-globale?onglet=tableau", icone: ChartColumn, motsCles: "indicateurs statistiques effectif pyramide des âges ancienneté précaires services graphique nombre de sorties départs kpi thèmes absences télétravail recrutement postes ouverts budget formation entretiens campagnes" },
  ],
  parcours: [
    { libelle: "Embauche", href: "/parcours", icone: UserCheck, motsCles: "parcours arrivée nouveau salarié onboarding reporter annuler embauches à venir candidat retenu recrutement finalisé préparer l'embauche lien d'activation compte accès mot de passe rattacher candidature ancien salarié" },
    { libelle: "Nouvelle embauche", href: "/parcours?vue=nouvelle", icone: UserPlus, motsCles: "parcours créer ajouter salarié fiche contrat matricule arrivée onboarding" },
    { libelle: "Sortie", href: "/parcours?onglet=sortie", icone: LogOut, motsCles: "parcours départ salarié offboarding effectuer une fin de contrat date de sortie motif licenciement rupture conventionnelle démission rupture anticipée retraite décès fin de période d'essai préavis certificat de travail portabilité" },
    { libelle: "Sortie en cours", href: "/parcours?onglet=sortie&sous=en-cours", icone: LogOut, motsCles: "parcours sorties prévues départs du mois annuler la sortie offboarding préavis" },
    { libelle: "Salarié sortie", href: "/parcours?onglet=sortie&sous=sortis", icone: LogOut, motsCles: "parcours salariés sortis anciens salariés départs passés sortie effective offboarding" },
    { libelle: "Intégration", href: "/parcours?onglet=integration", icone: Sprout, motsCles: "parcours accueil nouveau salarié onboarding période d'essai renouveler checklist matériel badge journée d'intégration entretiens contrat de travail avenant générer signature" },
  ],
  gta: [
    {
      libelle: "Espace Utilisateur",
      href: "/gta",
      icone: UserRound,
      motsCles: "absence abs congé vacances soldes compteurs cp rtt jdr cet récupération télétravail ttv maladie mon planning calendrier mes demandes date d'embauche premier jour",
    },
    { libelle: "Validations", espace: MANAGER, href: "/gta?onglet=manager", icone: ClipboardCheck, motsCles: "valider refuser demandes absence congé mon équipe manager", roles: ENCADRANTS },
    { libelle: "Planning d'équipe", espace: MANAGER, href: "/gta?onglet=manager&vue=planning", icone: CalendarRange, motsCles: "planning de mon équipe calendrier absence présence manager", roles: ENCADRANTS },
    {
      libelle: "Soldes & régularisations",
      espace: MANAGER,
      href: "/gta?onglet=manager&vue=variables",
      icone: TableProperties,
      motsCles: "mon équipe régulariser solde compteurs cp rtt récupération historique",
      roles: ENCADRANTS,
    },
    { libelle: "Validations", espace: EXPERT, href: "/gta?onglet=expert", icone: ClipboardCheck, motsCles: "backup rh valider refuser demandes absence congé entreprise hors mon équipe sans manager", roles: ADMIN },
    { libelle: "Planning d'équipe", espace: EXPERT, href: "/gta?onglet=expert&vue=planning", icone: CalendarRange, motsCles: "backup rh calendrier absence présence entreprise hors mon équipe", roles: ADMIN },
    {
      libelle: "Soldes & régularisations",
      espace: EXPERT,
      href: "/gta?onglet=expert&vue=variables",
      icone: TableProperties,
      motsCles: "backup rh régularisation régulariser solde compteurs cp rtt récupération historique entreprise",
      roles: ADMIN,
    },
    {
      libelle: "Infos utiles",
      href: "/gta?onglet=infos",
      icone: BookOpen,
      motsCles: "règles idcc 1513 ccn convention collective absence congé repos arrêt maladie durée du travail",
    },
  ],
  entretiens: [
    { libelle: "Mes entretiens", href: "/entretiens?onglet=mes-entretiens", icone: ClipboardList, motsCles: "évaluation annuel objectifs signature" },
    { libelle: "Mon équipe", href: "/entretiens?onglet=equipe", icone: Users, motsCles: "évaluer collaborateurs manager", roles: ENCADRANTS },
    { libelle: "Campagnes", href: "/entretiens?onglet=campagnes", icone: Megaphone, motsCles: "lancer relancer suivi", roles: ADMIN },
    { libelle: "9-box & Talents", href: "/entretiens?onglet=9box", icone: Grid3x3, motsCles: "matrice potentiel performance", roles: ADMIN },
  ],
  recrutement: [
    { libelle: "Vue d'ensemble", href: "/recrutement", icone: LayoutDashboard, motsCles: "pilotage accueil urgences besoins", droits: ["recrutement:equipe", "recrutement:manager"] },
    { libelle: "Demandes de recrutement", href: "/recrutement?vue=production&onglet=demandes", icone: ClipboardList, motsCles: "besoins postes validation pilotage", droits: ["recrutement:equipe"] },
    { libelle: "Offres", href: "/recrutement?vue=production&onglet=offres", icone: Briefcase, motsCles: "offres d'emploi annonces postes publier pilotage", droits: ["recrutement:equipe"] },
    { libelle: "Candidatures", href: "/recrutement?vue=production&onglet=candidatures", icone: FileUser, motsCles: "candidats cv entretiens de recrutement étapes pilotage", droits: ["recrutement:equipe"] },
    { libelle: "Indicateurs", href: "/recrutement?vue=production&onglet=tableau", icone: BarChart3, motsCles: "statistiques délais sources tableau de bord", droits: ["recrutement:equipe"] },
    { libelle: "Cooptations reçues", href: "/recrutement?vue=production&onglet=cooptations", icone: Gift, motsCles: "recommandations primes traiter", droits: ["recrutement:equipe"] },
    { libelle: "Offres à coopter", href: "/recrutement?onglet=offres", icone: Megaphone, motsCles: "offres d'emploi postes ouverts recommander talent cooptation" },
    { libelle: "Mes cooptations", href: "/recrutement?onglet=mes-cooptations", icone: ListChecks, motsCles: "recommandations prime candidat suivi" },
    { libelle: "Besoin de recrutement", href: "/recrutement?onglet=besoin", icone: SquarePen, motsCles: "demande poste manager", droits: ["recrutement:manager"] },
    { libelle: "Mon équipe", href: "/recrutement?onglet=mon-equipe", icone: UsersRound, motsCles: "postes candidats candidatures entretiens de recrutement manager", droits: ["recrutement:manager"] },
    { libelle: "Suivi des cooptations de mon équipe", href: "/recrutement?onglet=suivi-equipe", icone: Gift, motsCles: "recommandations manager postes", droits: ["recrutement:managerPoste"] },
  ],
  formation: [
    { libelle: "Catalogue", href: "/formation", icone: BookOpenCheck, motsCles: "formations inscription session souhait" },
    { libelle: "Mes demandes", href: "/formation?onglet=demandes", icone: ClipboardList, motsCles: "inscriptions souhaits suivi" },
    { libelle: "Besoins", href: "/formation?onglet=besoins", icone: ListChecks, motsCles: "recueil besoin valider équipe", droits: ["formation:manager", "formation:gestion"] },
    { libelle: "Mes formations", href: "/formation?onglet=suivi", icone: Route, motsCles: "suivi sessions attestations réalisées à venir" },
    { libelle: "Formations de mon équipe", href: "/formation?onglet=suivi&vue=equipe", icone: UsersRound, motsCles: "suivi collaborateurs sessions manager", droits: ["formation:manager"] },
    { libelle: "Pilotage des sessions", href: "/formation?onglet=suivi&vue=pilotage", icone: Route, motsCles: "suivi planifier planification liste d'attente présence", droits: ["formation:gestion"] },
    { libelle: "Budget", href: "/formation?onglet=budget", icone: Gauge, motsCles: "financement coûts dépenses enveloppes", droits: ["formation:manager", "formation:budget"] },
    { libelle: "Compétences", href: "/formation?onglet=competences", icone: Radar, motsCles: "niveaux référentiel radar cartographie auto-évaluation" },
    { libelle: "Propositions e-learning", href: "/formation?onglet=propositions", icone: Lightbulb, motsCles: "module expert proposer" },
    { libelle: "Mon équipe", href: "/formation?onglet=equipe", icone: Users, motsCles: "collaborateurs demandes d'inscription valider manager", droits: ["formation:manager"] },
    { libelle: "Gestion", href: "/formation?onglet=gestion", icone: Settings2, motsCles: "administrer catalogue formations sessions publier", droits: ["formation:gestion"] },
    { libelle: "Listes paramétrables", href: "/formation?onglet=gestion&vue=listes", icone: Settings2, motsCles: "gestion réglages paramètres de formation", droits: ["formation:parametrage"] },
  ],
  parametrage: [
    { libelle: "Entreprise", href: "/parametrage?onglet=entreprise", icone: Building2, motsCles: "siren siret naf convention collective idcc adresse" },
    {
      libelle: "Réglages GTA",
      href: "/parametrage?onglet=gta",
      icone: CalendarClock,
      motsCles: "cycles horaires collectifs temps de travail majorations heures supplémentaires jours fériés ponts fermeture",
    },
    {
      libelle: "Réglages Administration du personnel",
      href: "/parametrage?onglet=organisation",
      icone: Network,
      motsCles: "adp services postes sites types de documents catégories tickets mutuelle prévoyance",
    },
    { libelle: "Réglages Entretiens & Performance", href: "/parametrage?onglet=entretiens", icone: Target, motsCles: "compétences échelles matrice 9-box parcours" },
    { libelle: "Modèles Word", href: "/parametrage?onglet=document", icone: FileText, motsCles: "document contrat de travail cdi cdd avenant docx variables balises certificat de travail" },
    {
      libelle: "Annuaire des accès",
      href: "/parametrage?onglet=acces",
      icone: KeyRound,
      motsCles: "comptes rôles droits habilitations bloqué sans compte activation double authentification tester proxy",
    },
    {
      libelle: "Cybersécurité",
      href: "/parametrage?onglet=cybersecurite",
      icone: ShieldCheck,
      motsCles: "journal audit salarié créé embauche annulée sortie enregistrée sortie annulée lien d'activation compte activé export crise cyberattaque double authentification 2fa sécurité rgpd effacement données personnelles",
    },
    { libelle: "Historique", href: "/parametrage?onglet=historique", icone: History, motsCles: "journal modifications" },
  ],
};

/** Commandes du profil connecté. `droits` : ceux des modules qui les calculent ; `equipe` : manager d'une équipe ; `visite` : la page affichée propose une visite guidée. */
export function commandesPour(role: Role, service: string, droits: DroitModule[], { theme, visite, equipe }: { theme: Theme; visite: boolean; equipe: boolean }): Commande[] {
  const ouverte = (v: Vue) => (!v.roles || v.roles.includes(role) || (v.services ?? []).includes(service) || (equipe && v.equipe === true)) && (!v.droits || v.droits.some((d) => droits.includes(d)));
  const actions: Commande[] = [
    {
      id: "nouvelle-demande",
      groupe: "Actions rapides",
      libelle: "Nouvelle demande",
      espace: "GTA",
      motsCles: "poser demander absence abs congé vacances télétravail ttv cp rtt jdr récupération arrêt maladie",
      icone: CalendarPlus,
      principale: true,
      action: { href: "/gta" },
    },
    {
      id: "assistant",
      groupe: "Actions rapides",
      libelle: "Poser une question à l'assistant",
      espace: "SIRH",
      motsCles: "aide comment faire process procédure règle droits accès chatbot ia mode d'emploi fiche d'utilisation",
      icone: MessageCircleQuestionMark,
      principale: true,
      action: "assistant",
    },
    {
      id: "theme",
      groupe: "Actions rapides",
      libelle: theme === "clair" ? "Passer en mode sombre" : "Passer en mode clair",
      espace: "Affichage",
      motsCles: "thème clair sombre dark light basculer",
      icone: SunMoon,
      principale: true,
      action: "theme",
    },
  ];
  if (visite)
    actions.push({
      id: "visite",
      groupe: "Actions rapides",
      libelle: "Lancer la visite guidée",
      espace: "Cette page",
      motsCles: "aide tutoriel découvrir",
      icone: CircleHelp,
      principale: true,
      action: "visite",
    });

  const principales = PRINCIPALES[role];
  const versCommande = ({ libelle, href, icone, motsCles, espace: precise }: Vue, espace: string): Commande => ({
    id: href,
    groupe: "Navigation",
    libelle,
    espace: precise ?? espace,
    motsCles,
    icone,
    principale: principales.includes(href),
    action: { href },
  });
  const modules = modulesPour(role, service, equipe).flatMap((m) => {
    const vues = (VUES[m.id] ?? []).filter(ouverte);
    const entrees: Vue[] = !vues.length && !m.onglets.length ? [{ libelle: m.libelle, href: m.href, icone: m.icone, motsCles: m.description }] : [];
    const onglets: Vue[] = m.onglets.map(({ libelle, href, icone }) => ({ libelle, href, icone, motsCles: MOTS_ONGLETS[href] ?? "" }));
    const commandes = [...entrees, ...onglets, ...vues].map((v) => versCommande(v, v.libelle === m.libelle ? (m.bientot ? "Bientôt" : "Espace") : m.libelle));
    if (!vues.length && !m.onglets.length) return commandes.map((c) => ({ ...c, principale: true }));
    const titre = versCommande({ libelle: m.libelle, href: m.href, icone: m.icone, motsCles: "" }, "Espace");
    return [{ ...titre, id: `module:${m.id}`, principale: true, titreModule: true as const }, ...commandes];
  });
  return [...actions, ...SOCLE.filter(ouverte).map((v) => versCommande(v, v.espace)), ...modules];
}

/* ---------------------------------------------------------------- Recherche floue */

/** Minuscules, sans accents ni pluriel ; tout autre signe sépare les mots. */
const mots = (texte: string) =>
  texte
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((m) => (m.length > 3 ? m.replace(/[sx]$/, "") : m));

/**
 * Lettres de `saisie` présentes dans l'ordre dans `mot`, même initiale, et au moins la part `min` du mot :
 * « cpgn » trouve « campagnes », « planing » trouve « planning ».
 */
function abrege(saisie: string, mot: string, min: number): boolean {
  if (saisie.length < 3 || saisie[0] !== mot[0] || saisie.length < mot.length * min) return false;
  let i = 0;
  for (const lettre of mot) if (lettre === saisie[i]) i++;
  return i === saisie.length;
}

const PARTIEL = 5;
const ABREGE = 6;
const FAUTE = 7;

/** Longueur minimale d'une saisie corrigée : plus courte, une lettre changée donnerait n'importe quel mot. */
const MIN_FAUTE = 4;

/** Lettres doublées ramenées à une seule : « bulettin » et « bulletin » se lisent pareil. */
const sansDoubles = (m: string) => m.replace(/(.)\1/g, "$1");

/** Une seule faute sépare `a` de `b` : lettre fausse, en trop, oubliée, ou deux lettres voisines inversées. */
function uneFaute(a: string, b: string): boolean {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [resteA, resteB] = [a.slice(i), b.slice(i)];
  return (
    resteA.slice(1) === resteB.slice(1) ||
    resteA.slice(1) === resteB ||
    resteA === resteB.slice(1) ||
    (resteA.length > 1 && resteA[0] === resteB[1] && resteA[1] === resteB[0] && resteA.slice(2) === resteB.slice(2))
  );
}

/**
 * Rang d'un mot mal tapé, ou null : « recrutemnet » trouve « recrutement ». Dans le libellé et l'espace, affichés, le début d'un mot
 * suffit (saisie en cours) ; un mot-clé, qui ne se voit pas, doit être entier.
 */
function rangFaute(saisie: string, libelle: string[], espace: string[], motsCles: string[]): number | null {
  if (saisie.length < MIN_FAUTE) return null;
  const entier = (m: string) => m.length >= MIN_FAUTE && (uneFaute(saisie, m) || sansDoubles(saisie) === sansDoubles(m));
  const debut = (m: string) => entier(m) || (saisie.length > MIN_FAUTE && [-1, 0, 1].some((d) => m.length > saisie.length + d && uneFaute(saisie, m.slice(0, saisie.length + d))));
  if (libelle.some(debut)) return FAUTE;
  return espace.some(debut) || motsCles.some(entier) ? FAUTE + 1 : null;
}

/**
 * Rang d'un mot saisi, ou null s'il ne correspond à rien. Dans l'ordre : mot entier du libellé ou de l'espace (0), début du libellé (1),
 * début d'un de ses mots (2), mot-clé entier (3), début d'un mot-clé (4), milieu d'un mot (5), abréviation (6).
 * Les mots se lisent aussi collés : « 9box » trouve « 9-box ».
 */
function rang(saisie: string, libelle: string[], espace: string[], motsCles: string[]): number | null {
  const entier = (liste: string[]) => liste.some((m, i) => m === saisie || m + (liste[i + 1] ?? "") === saisie);
  const debute = (liste: string[]) => liste.some((_, i) => liste.slice(i).join("").startsWith(saisie));
  const autres = [...espace, ...motsCles];
  if (entier(libelle) || entier(espace)) return 0;
  if (libelle.join("").startsWith(saisie)) return 1;
  if (debute(libelle)) return 2;
  if (entier(autres)) return 3;
  if (debute(autres)) return 4;
  const tous = [...libelle, ...autres];
  if (saisie.length >= 3 && tous.some((m) => m.includes(saisie))) return PARTIEL;
  // Mots-clés plus stricts : ils ne sont pas affichés, une réponse approchée y serait incompréhensible.
  return libelle.some((m) => abrege(saisie, m, 0.5)) || autres.some((m) => abrege(saisie, m, 0.75)) ? ABREGE : null;
}

/**
 * Saisie d'une seule lettre : seuls les titres comptent. D'abord les modules et les pages principales qui commencent par elle, puis les
 * autres titres (pages, puis actions), puis les titres dont un autre mot commence par elle. Mots-clés en dernier recours.
 */
function rangLettre(lettre: string, c: Commande): number | null {
  const [premier = "", ...suite] = mots(c.libelle);
  if (premier.startsWith(lettre)) return c.groupe !== "Navigation" ? 2 : c.principale ? 0 : 1;
  // « d' », « de », « du » ne comptent pas.
  if (suite.some((m) => m.length > 2 && m.startsWith(lettre))) return 3;
  return mots(`${c.espace} ${c.motsCles}`).some((m) => m.startsWith(lettre)) ? PARTIEL : null;
}

/**
 * Commandes qui contiennent tous les mots saisis, de la plus proche à la moins proche ; à égalité, les pages principales d'abord.
 * Les correspondances partielles ou abrégées ne s'affichent qu'à défaut de mieux, et les fautes de frappe ne sont tolérées que si rien
 * d'autre ne correspond. Les groupes restent d'un seul tenant, celui de la
 * meilleure réponse en premier. Sans saisie : actions rapides et pages principales seulement, dans l'ordre de `PRINCIPALES`.
 */
export function filtrer(commandes: Commande[], saisie: string, role: Role): Commande[] {
  if (!saisie.trim()) {
    const pages = PRINCIPALES[role].flatMap((href) => commandes.filter((c) => c.id === href)).slice(0, MAX_PRINCIPALES);
    return [...commandes.filter((c) => c.groupe === "Actions rapides"), ...pages];
  }
  const cherches = mots(saisie);
  if (!cherches.length) return [];
  const lettre = cherches.length === 1 && cherches[0].length === 1 ? cherches[0] : null;
  const chercher = (avecFautes: boolean) => commandes
    .flatMap((c) => {
      const libelle = mots(c.libelle);
      const espace = mots(c.espace);
      const motsCles = mots(c.motsCles);
      const rangs = lettre ? [rangLettre(lettre, c)] : cherches.map((m) => rang(m, libelle, espace, motsCles) ?? (avecFautes ? rangFaute(m, libelle, espace, motsCles) : null));
      if (rangs.includes(null)) return [];
      const connus = rangs.map((r) => r ?? 0);
      return [{ c, pire: Math.max(...connus), score: connus.reduce((n, r) => n + r, 0) }];
    })
    .sort((a, b) => a.score - b.score || Number(b.c.principale) - Number(a.c.principale));
  const exactes = chercher(false);
  const trouvees = exactes.length || lettre ? exactes : chercher(true);
  const nettes = trouvees.filter((t) => t.pire < PARTIEL);
  const partielles = trouvees.filter((t) => t.pire === PARTIEL);
  const retenues = (nettes.length ? nettes : partielles.length ? partielles : trouvees).map((t) => t.c);
  const premier = retenues[0]?.groupe;
  return [...retenues.filter((c) => c.groupe === premier), ...retenues.filter((c) => c.groupe !== premier)];
}
