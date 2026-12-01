import { BookUser, FolderLock, UserRound, type LucideIcon } from "lucide-react";
import type { Role } from "@/core/auth/session";

export type Onglet = { href: string; libelle: string; icone: LucideIcon; roles: Role[] };
export type Module = { id: string; libelle: string; description: string; icone: LucideIcon; onglets: Onglet[] };

const TOUS: Role[] = ["RH_ADMIN", "MANAGER", "COLLABORATEUR"];

/** Un module n'a pas de page propre : il regroupe ses sous-onglets (menu latéral et accueil). */
const MODULES: Module[] = [
  {
    id: "administration-personnel",
    libelle: "Administration du personnel",
    description: "Dossiers et informations des salariés",
    icone: FolderLock,
    onglets: [
      { href: "/administration/mon-dossier", libelle: "Mon dossier", icone: UserRound, roles: TOUS },
      { href: "/administration/annuaire", libelle: "Annuaire", icone: BookUser, roles: ["RH_ADMIN", "MANAGER"] },
    ],
  },
];

/** Confort d'affichage uniquement : chaque page revérifie les droits côté serveur. */
export const modulesPour = (role: Role): Module[] =>
  MODULES.map((m) => ({ ...m, onglets: m.onglets.filter((o) => o.roles.includes(role)) })).filter(
    (m) => m.onglets.length > 0,
  );
