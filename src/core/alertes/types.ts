/** Types partagés (serveur et navigateur) du système d'alertes multi-modules. */

export const MODULES_ORIGINE = ["ADP", "GTA", "RECRUTEMENT", "FORMATION"] as const;
export type ModuleOrigine = (typeof MODULES_ORIGINE)[number];

export const NIVEAUX = ["ROUGE", "ORANGE", "VERT"] as const;
export type Niveau = (typeof NIVEAUX)[number];

/**
 * Élément de « Mes échanges » tel qu'envoyé à l'affichage (date déjà formatée côté serveur) :
 * - notification de module : `module` et `niveau` renseignés, expéditeur « Notification auto », affichée dans les pastilles ;
 * - mail interne entre collègues : `module` et `niveau` nuls, jamais dans les pastilles (icône boîte mail uniquement).
 */
export type Alerte = {
  id: number;
  module: ModuleOrigine | null;
  niveau: Niveau | null;
  intitule: string;
  lien: string;
  genereLe: string;
  lu: boolean;
  /** Nom de l'expéditeur humain ; null = « Notification auto » (ou ancien collaborateur pour un mail). */
  expediteur: string | null;
  /** Nombre de pièces jointes (mails uniquement). */
  nbPiecesJointes: number;
};

/** Mail interne (et non notification de module). */
export const estMail = (a: Pick<Alerte, "module">) => a.module === null;

/**
 * Libellé du bouton de redirection d'une notification, déduit de son lien cible (simple lecture du chemin,
 * sans dépendre d'aucun module) : ticket RH, document justificatif, ou demande en général.
 */
/** La notification renvoie vers une page interne autre que la messagerie elle-même (« Mes tickets » compte comme une cible). */
export const aUnLienCible = (lien: string) => /^\/([^/\\]|$)/.test(lien) && !/^\/mes-echanges\/?(?:[?#]|$)/.test(lien);

export function libelleAction(lien: string): string {
  if (/^\/administration\/mon-dossier\?onglet=espace/.test(lien)) return "Voir mon espace";
  if (/^\/parcours\/entretiens(?:[/?#]|$)/.test(lien)) return "Voir l'entretien";
  if (/^\/parcours\?onglet=integration/.test(lien)) return "Voir l'intégration";
  if (/^\/(?:administration\/tickets|communication\/tickets|mes-echanges\/tickets)(?:[/?#]|$)/.test(lien)) return "Voir le ticket";
  if (/^\/(?:administration\/(?:documents-salaries|mon-dossier)|communication\/documents)(?:[/?#]|$)/.test(lien)) return "Voir le document";
  return "Accéder à la demande";
}

/** Salarié affichable comme destinataire (badge À / Cc / Cci). */
export type Personne = { id: number; nom: string };
export type PersonneActive = Personne & { actif: boolean };

/** Contact favori (ou résultat de la recherche de favoris) : salarié présent, avec son poste et son service. */
export type Favori = Personne & { prenom: string; nomFamille: string; poste: string; service: string; matricule: number };

/** Le prénom ou le nom commence par la saisie (casse et accents ignorés). */
export const commencePar = (p: Pick<Favori, "prenom" | "nomFamille">, saisie: string) => {
  const q = sansAccents(saisie.trim());
  return sansAccents(p.prenom).startsWith(q) || sansAccents(p.nomFamille).startsWith(q);
};

/** Pièce jointe d'un mail, stockée en base par morceaux de `TAILLE_MORCEAU` octets. */
export type PieceJointe = { id: number; nom: string; type: string; taille: number; morceaux: number };

/** Message ouvert en lecture complète, façon e-mail. */
export type Message = Alerte & {
  corps: string;
  /** Expéditeur humain (null pour une notification auto) et s'il est encore présent dans l'entreprise. */
  expediteurPersonne: PersonneActive | null;
  destinataires: PersonneActive[];
  copies: PersonneActive[];
  /** Cci : tous pour l'expéditeur (dossier Envoyés), soi-même seulement pour un destinataire en Cci. */
  copiesCachees: PersonneActive[];
  piecesJointes: PieceJointe[];
  dansCorbeille: boolean;
  /** Message lu depuis le dossier « Envoyés ». */
  envoye: boolean;
};

/** Ligne du dossier « Envoyés ». */
export type Envoi = { id: number; objet: string; destinataires: string; envoyeLe: string; nbPiecesJointes: number };

/** Pièces jointes : 25 Mo au plus par message (comme Gmail / Outlook), transférées par morceaux de 512 Kio. */
export const TAILLE_MAX_PJ = 25 * 1024 * 1024;
export const TAILLE_MORCEAU = 512 * 1024;
/** Types prévisualisables directement dans le mail (le SVG, qui peut contenir du script, en est exclu). */
export const TYPES_APERCU = ["application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp"];

/** « 845 Ko », « 3,4 Mo ». */
export const formaterTaille = (octets: number) =>
  octets < 1024 * 1024
    ? `${Math.max(1, Math.round(octets / 1024)).toLocaleString("fr-FR")} Ko`
    : `${(Math.round(octets / 104857.6) / 10).toLocaleString("fr-FR")} Mo`;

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
export const BADGES_MODULE: Record<ModuleOrigine, string> = { ADP: "ADP", GTA: "GTA", RECRUTEMENT: "Recrutement", FORMATION: "Formation" };

export const LIBELLES_NIVEAU: Record<Niveau, string> = { ROUGE: "Rouge", ORANGE: "Orange", VERT: "Verte" };

/** Classes de couleur par niveau (pastille pleine). */
export const COULEURS_NIVEAU: Record<Niveau, string> = {
  ROUGE: "bg-red-500",
  ORANGE: "bg-orange-400",
  VERT: "bg-emerald-500",
};

/** Corbeille : conservation avant purge définitive. */
export const JOURS_CORBEILLE = 30;
/** Pièce jointe d'un brouillon jamais envoyé : au-delà, elle ne compte plus et sera purgée. */
export const HEURES_PJ_BROUILLON = 24;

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
