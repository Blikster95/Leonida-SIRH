import type { Role } from "@/core/auth/session";

/** Types, libellés et filtres (serveur et navigateur) de l'onglet « Annuaire des accès ». */

/** État du compte, du plus au moins prioritaire : un salarié sorti n'a plus accès, même si son compte existe encore. */
export const ETATS_COMPTE = { ACTIF: "Actif", BLOQUE: "Bloqué", SANS_COMPTE: "Sans compte", SORTI: "Salarié sorti" } as const;
export type EtatCompte = keyof typeof ETATS_COMPTE;

export const LIBELLES_ROLE: Record<Role, string> = { RH_ADMIN: "RH / Admin", MANAGER: "Manager", COLLABORATEUR: "Collaborateur" };

/** Rôle qui ne correspond pas aux rattachements (`id_manager`) des salariés présents. */
export const ECARTS = {
  ENCADRE_SANS_ROLE: "Encadre sans le rôle Manager",
  ROLE_SANS_EQUIPE: "Manager sans équipe",
} as const;
export type Ecart = keyof typeof ECARTS;

export type CompteAcces = {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  service: string;
  manager: string | null;
  role: Role;
  etat: EtatCompte;
  /** Fin du blocage, compte bloqué uniquement. */
  bloqueJusqua: Date | null;
  doubleAuth: boolean;
  ecart: Ecart | null;
  /** Salariés présents rattachés à cette personne. */
  equipe: number;
};

/** Filtres bruts de l'adresse : une valeur inconnue est ignorée. */
export type FiltresAcces = { q?: string; role?: string; service?: string; etat?: string; double_auth?: string; ecart?: string };
