import type { Role } from "@/core/auth/session";

/**
 * Registre des modules qui ont leur propre visite guidée. La dernière étape de la visite de l'accueil en tire ses boutons
 * d'accès direct : y déclarer un module suffit. Confort d'affichage : chaque page revérifie les droits.
 */
export type VisiteModule = {
  /** Identifiant du module dans `menu.ts`, ou nom de l'écran servi hors de ce menu (« Mon dossier », « Annuaire »). */
  id: string;
  /** Nom court, affiché sur le bouton et dans le texte. */
  label: string;
  /** Page du module où se trouve le bouton « Visite guidée ». */
  href: string;
  roles: Role[];
  /** Services qui y accèdent aussi, quel que soit le rôle (ex. RH), comme dans `menu.ts`. */
  services?: string[];
  /** Services dont les managers y accèdent aussi (Direction : les directeurs). */
  servicesManagers?: string[];
  /** Ouvert aussi à un manager d'équipe (`estManagerEquipe`, `@/core/auth/equipe`), comme dans `menu.ts`. */
  equipe?: true;
};

const TOUS: Role[] = ["COLLABORATEUR", "MANAGER", "RH_ADMIN"];

const VISITES_MODULES: VisiteModule[] = [
  { id: "mon-dossier", label: "Mon dossier", href: "/administration/mon-dossier", roles: TOUS },
  { id: "annuaire", label: "Annuaire", href: "/administration/annuaire", roles: ["MANAGER", "RH_ADMIN"] },
  { id: "administration-personnel", label: "Administration du personnel", href: "/administration", roles: ["RH_ADMIN"], services: ["RH"] },
  { id: "communication", label: "Communication", href: "/communication", roles: ["RH_ADMIN"], services: ["RH"] },
  { id: "vue-globale", label: "Vue globale", href: "/vue-globale", roles: ["RH_ADMIN"], services: ["RH"], servicesManagers: ["DIRE", "DIR"], equipe: true },
  { id: "parcours", label: "Parcours", href: "/parcours", roles: ["RH_ADMIN"], services: ["RH"] },
  { id: "recrutement", label: "Recrutement", href: "/recrutement", roles: TOUS },
  { id: "gta", label: "GTA", href: "/gta", roles: TOUS },
  { id: "entretiens", label: "Entretiens", href: "/entretiens", roles: TOUS },
  { id: "formation", label: "Formation", href: "/formation", roles: TOUS },
  { id: "parametrage", label: "Paramétrage", href: "/parametrage", roles: ["RH_ADMIN"] },
];

export const visitesPour = (role: Role, service?: string, equipe = false): VisiteModule[] =>
  VISITES_MODULES.filter(
    (v) =>
      v.roles.includes(role) ||
      (equipe && v.equipe === true) ||
      (service !== undefined && ((v.services ?? []).includes(service) || (role === "MANAGER" && (v.servicesManagers ?? []).includes(service)))),
  );
