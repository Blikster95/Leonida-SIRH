import type { Role } from "@/core/auth/session";

/** Compte connecté, vu par l'assistant : droits relus en base à chaque question, jamais fournis par le navigateur. */
export type ProfilAssistant = {
  role: Role;
  service: string;
  /** Droits calculés par les modules, préfixés par leur espace : `formation:gestion`, `recrutement:equipe`, `gta:manager`… */
  droits: string[];
};

export type GenrePassage = "objectif" | "process" | "question" | "regle" | "action" | "prerequis" | "acces" | "source";

/** Plus petit texte cité par l'assistant : toujours repris tel quel d'une fiche. */
export type Passage = {
  genre: GenrePassage;
  /** Question, nom de la procédure ou libellé du bouton ; vide pour une règle ou un prérequis. */
  titre: string;
  lignes: string[];
  /** Profil concerné, pour une ligne de `droitsAcces`. */
  public?: string;
  /** Rubrique ouverte à ces seuls rôles ou services ; absent : même accès que la fiche. */
  roles?: Role[];
  services?: string[];
};

/** Fiche d'utilisation d'un module, ramenée à un format commun. */
export type FicheAssistant = {
  id: string;
  espace: string;
  /** Libellé exact de l'écran ; null : présentation générale de l'espace. */
  onglet: string | null;
  chemin: string;
  /** Page à ouvrir ; null : écran propre à un élément, ou dont l'ouverture laisse une trace. */
  href: string | null;
  roles: Role[];
  services: string[];
  /** Quand il est renseigné, il décide seul : l'un de ces droits suffit, quel que soit le rôle. */
  droits: string[] | null;
  /** Autre emplacement du même écran, pour un compte qui n'a aucun des droits `sauf`. */
  variante?: { sauf: string[]; onglet: string; chemin: string; href: string | null };
  motsCles: string[];
  passages: Passage[];
};

export type ReponseAssistant = {
  /** `inconnu` : absent des fiches, ou réservé à un autre profil. La réponse est la même, pour ne rien révéler. */
  statut: "reponse" | "inconnu" | "aide";
  titre: string;
  texte: string[];
  /** Procédure numérotée. */
  etapes: string[];
  /** Règles et blocages en rapport avec la question. */
  aSavoir: string[];
  ecran: { chemin: string; href: string | null } | null;
  /** Rappel de simulation (paie, DSN). */
  rappel: string | null;
  /** Questions auxquelles les fiches ouvertes au profil répondent. */
  suggestions: string[];
};

export const QUESTION_MAX = 300;
