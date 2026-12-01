import { Users, type LucideIcon } from "lucide-react";

export type ModuleNav = { href: string; libelle: string; icone: LucideIcon };
export type SectionNav = { titre: string; modules: ModuleNav[] };

/** Ajouter un module = créer src/app/(app)/<module> puis l'inscrire ici. */
export const NAVIGATION: SectionNav[] = [
  {
    titre: "Collaborateurs",
    modules: [{ href: "/annuaire", libelle: "Annuaire & Dossiers Salariés", icone: Users }],
  },
];
