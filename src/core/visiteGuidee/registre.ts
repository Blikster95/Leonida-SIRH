import type { Role } from "@/core/auth/session";

/**
 * Registre des modules qui ont leur propre visite guidée. La dernière étape de la visite de l'accueil en tire ses boutons
 * « Découvrir … » et son texte : y déclarer un module suffit. Confort d'affichage : chaque page revérifie les droits.
 */
export type VisiteModule = {
  /** Identifiant du module dans `menu.ts`. */
  id: string;
  /** Nom court, affiché sur le bouton et dans le texte. */
  label: string;
  /** Page du module où se trouve le bouton « Visite guidée ». */
  href: string;
  roles: Role[];
};

const TOUS: Role[] = ["COLLABORATEUR", "MANAGER", "RH_ADMIN"];

const VISITES_MODULES: VisiteModule[] = [
  { id: "gta", label: "GTA", href: "/gta", roles: TOUS },
  { id: "entretiens", label: "Entretiens", href: "/entretiens", roles: TOUS },
  { id: "parametrage", label: "Paramétrage", href: "/parametrage", roles: ["RH_ADMIN"] },
];

export const visitesPour = (role: Role): VisiteModule[] => VISITES_MODULES.filter((v) => v.roles.includes(role));
