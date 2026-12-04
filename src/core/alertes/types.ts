/** Types partagés (serveur et navigateur) du système d'alertes multi-modules. */

export const MODULES_ORIGINE = ["ADP", "GTA", "RECRUTEMENT"] as const;
export type ModuleOrigine = (typeof MODULES_ORIGINE)[number];

export const NIVEAUX = ["ROUGE", "ORANGE", "VERT"] as const;
export type Niveau = (typeof NIVEAUX)[number];

/** Alerte telle qu'envoyée à l'affichage : la date est déjà formatée côté serveur. */
export type Alerte = {
  id: number;
  module: ModuleOrigine;
  niveau: Niveau;
  intitule: string;
  lien: string;
  genereLe: string;
  lu: boolean;
  /** Nom de l'expéditeur humain ; null = « Notification auto » (aucune réponse possible). */
  expediteur: string | null;
};

/** Salarié affichable comme destinataire (badge À / Cc / Cci). */
export type Personne = { id: number; nom: string };

/** Message ouvert en lecture complète, façon e-mail. */
export type Message = Alerte & {
  corps: string;
  /** Expéditeur humain (null pour une notification auto) et s'il est encore présent dans l'entreprise. */
  expediteurPersonne: (Personne & { actif: boolean }) | null;
  destinataire: string;
  copies: (Personne & { actif: boolean })[];
  dansCorbeille: boolean;
};

/**
 * Numéros de pagination « annuaire » : 3 premières pages, 3 dernières, et la page active ± 1.
 * « ... » marque chaque saut entre deux numéros non consécutifs ; jusqu'à 6 pages, tous les numéros.
 * Ex. sur 20 pages : page 1 -> 1 2 3 ... 18 19 20 ; page 6 -> 1 2 3 ... 5 6 7 ... 18 19 20 ; page 4 -> 1 2 3 4 5 ... 18 19 20.
 */
export function numerosDePage(page: number, total: number): (number | "...")[] {
  const pages = new Set<number>();
  for (const n of [1, 2, 3, total - 2, total - 1, total, page - 1, page, page + 1]) {
    if (n >= 1 && n <= total) pages.add(n);
  }
  const tries = [...pages].sort((a, b) => a - b);
  return tries.flatMap((n, i) => (i > 0 && n - tries[i - 1] > 1 ? (["...", n] as const) : [n]));
}

/** Auto-complétion des destinataires : nombre minimal de caractères saisis. */
export const MIN_RECHERCHE = 3;
/** « Éloïse » -> « eloise » : comparaison insensible à la casse et aux accents. */
export const sansAccents = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr");

export const EXPEDITEUR_AUTO = "Notification auto";
export const BADGES_MODULE: Record<ModuleOrigine, string> = { ADP: "ADP", GTA: "GTA", RECRUTEMENT: "Recrutement" };

export const LIBELLES_NIVEAU: Record<Niveau, string> = { ROUGE: "Rouge", ORANGE: "Orange", VERT: "Verte" };
export const LIBELLES_MODULE: Record<ModuleOrigine, string> = {
  ADP: "Administration du personnel",
  GTA: "GTA",
  RECRUTEMENT: "Recrutement",
};

/** Classes de couleur par niveau (pastille pleine). */
export const COULEURS_NIVEAU: Record<Niveau, string> = {
  ROUGE: "bg-red-500",
  ORANGE: "bg-orange-400",
  VERT: "bg-emerald-500",
};

/** Corbeille : conservation avant purge définitive. */
export const JOURS_CORBEILLE = 30;

const LIGNE = 20;
const SUITE = "...";
const taille = (s: string) => Array.from(s).length;

/**
 * Intitulé sur 2 lignes de 20 caractères au plus, sans jamais couper un mot :
 * - un mot qui ne tient pas sur la ligne 1 passe en entier au début de la ligne 2 ;
 * - si un mot ne tient plus sur la ligne 2, il disparaît et la ligne se termine par « ... »,
 *   « ... » compris dans les 20 caractères (on retire des mots tant que nécessaire).
 * Seule exception : un mot de plus de 20 caractères, qui ne tient sur aucune ligne,
 * est tronqué à 17 caractères suivis de « ... ».
 */
export function decouperIntitule(intitule: string): [string, string] {
  const mots = intitule.trim().split(/\s+/).filter(Boolean);
  const lignes: [string[], string[]] = [[], []];
  let l = 0;
  for (let i = 0; i < mots.length; i++) {
    const mot = mots[i];
    const actuelle = lignes[l];
    const avec = taille([...actuelle, mot].join(" "));
    if (avec <= LIGNE) {
      actuelle.push(mot);
      continue;
    }
    if (l === 0 && actuelle.length > 0) {
      l = 1;
      i--; // le mot repasse, en entier, au début de la ligne 2
      continue;
    }
    // Débordement définitif (ligne 2, ou mot isolé de plus de 20 caractères).
    if (actuelle.length === 0) {
      actuelle.push(Array.from(mot).slice(0, LIGNE - SUITE.length).join("") + SUITE);
    } else {
      while (actuelle.length > 0 && taille(actuelle.join(" ") + SUITE) > LIGNE) actuelle.pop();
      if (actuelle.length > 0) actuelle[actuelle.length - 1] += SUITE;
      else actuelle.push(SUITE);
    }
    return [lignes[0].join(" "), lignes[1].join(" ")];
  }
  return [lignes[0].join(" "), lignes[1].join(" ")];
}
