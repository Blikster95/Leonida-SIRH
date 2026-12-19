import { BookUser, CalendarClock, CalendarX2, FileSignature, FolderLock, Globe2, GraduationCap, IdCard, MessagesSquare, Settings2, ShieldPlus, Target, UserPlus, UserRound, type LucideIcon } from "lucide-react";
import type { Role } from "@/core/auth/session";

/** Onglet visible pour les rôles `roles`, ou pour tout salarié des `services` listés (ex. service RH). */
export type Onglet = { href: string; libelle: string; icone: LucideIcon; roles: Role[]; services?: string[] };
/**
 * Deux formes de module :
 * - avec `onglets` : pas de page propre, le menu latéral et l'accueil listent ses sous-onglets ;
 * - avec `href` : une entrée unique vers la page d'accueil du module, qui gère elle-même
 *   ses sous-onglets internes dans `src/modules/<module>/` (sans toucher à `src/core/`).
 */
export type Module = {
  id: string;
  libelle: string;
  description: string;
  icone: LucideIcon;
  onglets: Onglet[];
  href?: string;
  roles?: Role[];
  /** Entrée `href` visible aussi pour tout salarié de ces services (ex. service RH), quel que soit son rôle. */
  services?: string[];
  /** Module annoncé mais pas encore développé : badge « Bientôt » dans le menu latéral. */
  bientot?: true;
};

const TOUS: Role[] = ["RH_ADMIN", "MANAGER", "COLLABORATEUR"];

const MODULES: Module[] = [
  {
    id: "administration-personnel",
    libelle: "Administration du personnel",
    description: "Dossiers et informations des salariés",
    icone: FolderLock,
    onglets: [
      { href: "/administration/mon-dossier", libelle: "Mon dossier", icone: UserRound, roles: TOUS },
      { href: "/administration/annuaire", libelle: "Annuaire", icone: BookUser, roles: ["RH_ADMIN", "MANAGER"] },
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
    description: "Import / Export des données salariés",
    icone: Globe2,
    href: "/vue-globale",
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
    description: "Catalogue, besoins et compétences (bientôt disponible)",
    icone: GraduationCap,
    href: "/formation",
    roles: TOUS,
    bientot: true,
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

/** Confort d'affichage uniquement : chaque page revérifie les droits côté serveur. */
export const modulesPour = (role: Role, service?: string): Module[] =>
  MODULES.map((m) => ({
    ...m,
    onglets: m.onglets.filter((o) => o.roles.includes(role) || (service !== undefined && (o.services ?? []).includes(service))),
  })).filter((m) =>
    m.href
      ? (m.roles ?? TOUS).includes(role) || (service !== undefined && (m.services ?? []).includes(service))
      : m.onglets.length > 0,
  );
