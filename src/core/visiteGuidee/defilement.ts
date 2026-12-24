import { avecVisite, memeAdresse, sansVisite } from "./adresse";

/**
 * Défilement commun à toutes les visites guidées (navigateur uniquement) : fluide d'une étape à l'autre, puis retour à l'écran
 * (onglet, sous-onglet, filtres) et à la position de départ quand la visite se termine. Avec « réduire les animations », les
 * déplacements sont immédiats.
 */
export const comportementDefilement = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";

type Depart = {
  /** Écran affiché : l'onglet, le sous-onglet et les filtres vivent dans l'adresse. */
  adresse: string;
  haut: number;
  /** Conteneurs défilants que la visite a déplacés. */
  conteneurs: Map<Element, { left: number; top: number }>;
  /** La visite a ouvert un autre onglet (`remonterPuis`) : l'écran de départ est à rouvrir. */
  quitte: boolean;
};
let depart: Depart | null = null;

const adresseAffichee = () => `${window.location.pathname}${window.location.search}`;

/** À appeler au clic sur « Visite guidée », avant toute autre action. */
export function memoriserDepart() {
  retour = null;
  depart = { adresse: sansVisite(adresseAffichee() + window.location.hash), haut: window.scrollY, conteneurs: new Map(), quitte: false };
}

/** Ouvre une adresse sans toucher au défilement : `router.replace(adresse, { scroll: false })`. */
export type Ouvrir = (adresse: string) => void;

/** Retour à l'écran de départ en cours, null sinon. */
let retour: object | null = null;
/** Pendant ce retour, ne pas réécrire l'adresse (`history.replaceState`) : Next.js abandonnerait l'ouverture en cours. */
export const retourEnCours = () => retour !== null;

/** Squelette commun à l'écran (`@/core/navigation/Chargement`) : les blocs vont arriver, une étape ne doit pas être sautée. */
export const enChargement = () => document.querySelector("[data-chargement]") !== null;

/** Délai laissé au bouton d'une visite pour réapparaître après un changement d'onglet. */
const RETOUR_BOUTON_MS = 2000;

/** Bouton de la visite retiré de l'écran : la visite prend fin s'il n'est pas revenu, une fois l'écran suivant chargé. */
export function finirSiQuittee(affiche: () => boolean, finir: () => void) {
  const verifier = () => {
    if (affiche()) return;
    if (enChargement()) setTimeout(verifier, RETOUR_BOUTON_MS);
    else finir();
  };
  setTimeout(verifier, RETOUR_BOUTON_MS);
}

/** Au-delà, l'écran de départ ne répond pas : la page reste telle quelle. */
const RETOUR_MS = 30_000;
/** Écran de départ rouvert : délai laissé à son contenu pour retrouver la hauteur nécessaire au défilement. */
const CONTENU_MS = 2_000;

/**
 * Fin de la visite (Terminer, Passer, croix ou Échap), une fois sa fenêtre fermée. Sans effet au second appel : l'événement
 * `close` peut suivre le clic de près d'une seconde. À ne pas appeler quand la page est quittée. Si la visite a changé d'onglet,
 * `ouvrir` rouvre d'abord l'écran de départ. Le focus revient au bouton (`data-visite-guidee`), remplacé par ce changement.
 */
export function revenirAuDepart(ouvrir?: Ouvrir) {
  if (!depart) return;
  const { adresse, haut, conteneurs, quitte } = depart;
  depart = null;
  const replacer = () => {
    boutonVisite()?.focus({ preventScroll: true });
    const behavior = comportementDefilement();
    conteneurs.forEach((position, c) => c.isConnected && c.scrollTo({ ...position, behavior }));
    window.scrollTo({ top: haut, behavior });
  };
  if (quitte && ouvrir) rouvrir(adresse, haut, ouvrir, replacer);
  else replacer();
}

const boutonVisite = () =>
  [...document.querySelectorAll<HTMLButtonElement>("[data-visite-guidee]")].find((b) => !b.disabled && b.getClientRects().length > 0);

/**
 * Rouvre l'écran de départ, puis `replacer` dès que son bouton est affiché. Adresse marquée `visite=1` : ce n'est pas une ouverture
 * par l'utilisateur, aucun automatisme (purge, notification lue…) ne doit se jouer ; la marque est retirée à l'arrivée.
 */
function rouvrir(adresse: string, haut: number, ouvrir: Ouvrir, replacer: () => void) {
  const moi = {};
  retour = moi;
  const cible = avecVisite(adresse);
  const origine = adresseAffichee();
  const debut = performance.now();
  let arrivee: number | null = null;
  // L'utilisateur a repris la main : l'onglet est rendu, mais ni le défilement ni le focus ne lui sont imposés.
  let repris = false;
  const reprendre = () => {
    repris = true;
  };
  const gestes = ["pointerdown", "wheel", "touchstart"] as const;
  gestes.forEach((g) => window.addEventListener(g, reprendre, { passive: true }));
  const finir = () => {
    gestes.forEach((g) => window.removeEventListener(g, reprendre));
    if (retour === moi) retour = null;
  };
  const suivre = () => {
    const maintenant = performance.now();
    const affichee = adresseAffichee();
    if (retour !== moi || maintenant - debut > RETOUR_MS) return finir();
    if (arrivee === null) {
      if (memeAdresse(affichee, cible)) {
        arrivee = maintenant;
        window.history.replaceState(null, "", adresse);
      } else if (!memeAdresse(affichee, origine)) return finir(); // Autre page ouverte entre-temps.
    } else if (!memeAdresse(affichee, adresse)) return finir();
    else if (repris) return finir();
    else if (boutonVisite() && !enChargement() && (maintenant - arrivee > CONTENU_MS || document.documentElement.scrollHeight - window.innerHeight >= haut)) {
      finir();
      return replacer();
    }
    requestAnimationFrame(suivre);
  };
  ouvrir(cible);
  requestAnimationFrame(suivre);
}

/** Amène un bloc à l'écran, en retenant la position des conteneurs défilants qui l'entourent. */
export function montrerBloc(bloc: Element, block: ScrollLogicalPosition) {
  for (let c = bloc.parentElement; c && c !== document.body; c = c.parentElement)
    if (depart && !depart.conteneurs.has(c) && (c.scrollHeight > c.clientHeight || c.scrollWidth > c.clientWidth))
      depart.conteneurs.set(c, { left: c.scrollLeft, top: c.scrollTop });
  bloc.scrollIntoView({ block, behavior: comportementDefilement() });
}

/** Position immobile pendant ce délai : le défilement est terminé, ou interrompu par l'utilisateur. */
const ARRET_MS = 200;

/** Défilement d'une étape. `reste` : pixels encore à parcourir, pour placer la bulle d'emblée à son emplacement final. */
export function creerDefilement() {
  let cible: number | null = null;
  let derniere = 0;
  let depuis = 0;
  return {
    vers(top: number) {
      cible = top;
      derniere = window.scrollY;
      depuis = performance.now();
      window.scrollTo({ top, behavior: comportementDefilement() });
    },
    reste(): number {
      if (cible === null) return 0;
      const y = window.scrollY;
      const maintenant = performance.now();
      if (y !== derniere) {
        derniere = y;
        depuis = maintenant;
      }
      if (Math.abs(cible - y) < 1 || maintenant - depuis > ARRET_MS) cible = null;
      return cible === null ? 0 : cible - y;
    },
  };
}

/**
 * Avant d'ouvrir l'onglet de l'étape suivante : remonte en douceur en haut de la page, sinon un onglet plus court ferait
 * sauter l'écran. Renvoie l'annulation, à rendre par l'effet appelant.
 */
export function remonterPuis(ouvrirOnglet: () => void): () => void {
  const suite = () => {
    if (depart) depart.quitte = true;
    ouvrirOnglet();
  };
  if (window.scrollY < 1 || comportementDefilement() === "instant") {
    suite();
    return () => {};
  }
  const defilement = creerDefilement();
  defilement.vers(0);
  const attendre = () => {
    if (defilement.reste() === 0) suite();
    else image = requestAnimationFrame(attendre);
  };
  let image = requestAnimationFrame(attendre);
  return () => cancelAnimationFrame(image);
}
