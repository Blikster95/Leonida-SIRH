import { CalendarClock, CalendarX2, FileSignature, FolderLock, Globe2, GraduationCap, IdCard, MessagesSquare, Route, Settings2, ShieldPlus, Target, UserPlus, type LucideIcon } from "lucide-react";
import type { Role } from "@/core/auth/session";

/** Onglet visible pour les rôles `roles`, ou pour tout salarié des `services` listés (ex. service RH). */
export type Onglet = { href: string; libelle: string; icone: LucideIcon; roles: Role[]; services?: string[] };
/**
 * Chaque module a une entrée unique (`href`) dans le menu latéral, vers sa page d'accueil, et gère lui-même ses
 * sous-onglets dans `src/modules/<module>/` (sans toucher à `src/core/`). `onglets` (ADP seulement) : ses onglets
 * horizontaux, déclarés ici car la carte de l'accueil et la palette de commandes les proposent aussi.
 */
export type Module = {
  id: string;
  libelle: string;
  description: string;
  icone: LucideIcon;
  onglets: Onglet[];
  href: string;
  roles?: Role[];
  /** Entrée `href` visible aussi pour tout salarié de ces services (ex. service RH), quel que soit son rôle. */
  services?: string[];
  /** Entrée visible aussi pour un manager d'équipe (`estManagerEquipe`, `@/core/auth/equipe`). */
  equipe?: true;
  /** Module annoncé mais pas encore développé : badge « Bientôt » dans le menu latéral. */
  bientot?: true;
};

const TOUS: Role[] = ["RH_ADMIN", "MANAGER", "COLLABORATEUR"];
/** Codes du service Direction (`DIRE` en base, `DIR` dans l'ancienne liste). */
export const SERVICES_DIRECTION = ["DIRE", "DIR"];

/** Écrans personnels ou transverses, servis par l'ADP mais hors de son menu : « Mon dossier » (menu du profil, tous). */
export const MON_DOSSIER = "/administration/mon-dossier";
/** « Annuaire » : barre supérieure, à droite de la recherche. Un collaborateur n'y a pas accès (il voit « Mon dossier »). */
export const ANNUAIRE = "/administration/annuaire";
export const ROLES_ANNUAIRE: Role[] = ["MANAGER", "RH_ADMIN"];

const MODULES: Module[] = [
  {
    id: "administration-personnel",
    libelle: "Administration du personnel",
    description: "Dossiers et informations des salariés",
    icone: FolderLock,
    href: "/administration",
    roles: ["RH_ADMIN"],
    services: ["RH"],
    onglets: [
      { href: "/administration/dossiers-personnels", libelle: "Dossier personnel", icone: IdCard, roles: ["RH_ADMIN"], services: ["RH"] },
      { href: "/administration/contrats", libelle: "Contrat", icone: FileSignature, roles: ["RH_ADMIN"], services: ["RH"] },
      { href: "/administration/evenements", libelle: "Événement", icone: CalendarX2, roles: ["RH_ADMIN"], services: ["RH"] },
      { href: "/administration/protection-sociale", libelle: "Protection sociale", icone: ShieldPlus, roles: ["RH_ADMIN"], services: ["RH"] },
    ],
  },
  {
    id: "communication",
    libelle: "Communication",
    description: "Suivi des tickets RH et des documents salariés",
    icone: MessagesSquare,
    href: "/communication",
    roles: ["RH_ADMIN"],
    services: ["RH"],
    onglets: [],
  },
  {
    id: "vue-globale",
    libelle: "Vue globale",
    description: "Import / Export des données salariés, récapitulatif mensuel, tableau de bord RH",
    icone: Globe2,
    href: "/vue-globale",
    roles: ["RH_ADMIN"],
    // Direction : tableau de bord (la page revérifie que c'est un directeur). Managers : récapitulatif et tableau de bord de leur équipe.
    services: ["RH", ...SERVICES_DIRECTION],
    equipe: true,
    onglets: [],
  },
  {
    id: "parcours",
    libelle: "Parcours",
    description: "Embauche, sortie et intégration des salariés",
    icone: Route,
    href: "/parcours",
    roles: ["RH_ADMIN"],
    services: ["RH"],
    onglets: [],
  },
  {
    id: "recrutement",
    libelle: "Recrutement",
    description: "Offres, candidats et embauches",
    icone: UserPlus,
    href: "/recrutement",
    roles: TOUS,
    onglets: [],
  },
  {
    id: "gta",
    libelle: "GTA",
    description: "Gestion des temps et des activités",
    icone: CalendarClock,
    href: "/gta",
    roles: TOUS,
    onglets: [],
  },
  {
    id: "entretiens",
    libelle: "Entretiens & Performance",
    description: "Campagnes et suivi des entretiens",
    icone: Target,
    href: "/entretiens",
    roles: TOUS,
    onglets: [],
  },
  {
    id: "formation",
    libelle: "Formation",
    description: "Catalogue, besoins, suivi, budget et référentiel de compétences",
    icone: GraduationCap,
    href: "/formation",
    roles: TOUS,
    onglets: [],
  },
  {
    id: "parametrage",
    libelle: "Paramétrage",
    description: "Entreprise, cycles de travail et organisation",
    icone: Settings2,
    href: "/parametrage",
    roles: ["RH_ADMIN"],
    onglets: [],
  },
];

/** Confort d'affichage uniquement : chaque page revérifie les droits côté serveur. `equipe` : le compte est manager d'une équipe. */
export const modulesPour = (role: Role, service?: string, equipe = false): Module[] =>
  MODULES.map((m) => ({
    ...m,
    onglets: m.onglets.filter((o) => o.roles.includes(role) || (service !== undefined && (o.services ?? []).includes(service))),
  })).filter((m) => (m.roles ?? TOUS).includes(role) || (service !== undefined && (m.services ?? []).includes(service)) || (equipe && m.equipe === true));
