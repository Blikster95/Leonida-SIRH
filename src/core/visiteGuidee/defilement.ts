/**
 * Défilement commun à toutes les visites guidées (navigateur uniquement) : fluide d'une étape à l'autre, puis retour à la
 * position de départ quand la visite se termine. Avec « réduire les animations », les déplacements sont immédiats.
 */
export const comportementDefilement = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";

/** Position au lancement : la page, et les conteneurs défilants que la visite a déplacés. */
let depart: { haut: number; conteneurs: Map<Element, { left: number; top: number }> } | null = null;

/** À appeler au clic sur « Visite guidée », avant toute autre action. */
export function memoriserDepart() {
  depart = { haut: window.scrollY, conteneurs: new Map() };
}

/**
 * Fin de la visite (Terminer, Passer, croix ou Échap), une fois sa fenêtre fermée. Sans effet au second appel : l'événement
 * `close` peut suivre le clic de près d'une seconde. À ne pas appeler quand la page est quittée. Le focus revient au bouton
 * (`data-visite-guidee`), qui a pu être remplacé par un changement d'onglet.
 */
export function revenirAuDepart() {
  if (!depart) return;
  const { haut, conteneurs } = depart;
  depart = null;
  document.querySelector<HTMLElement>("[data-visite-guidee]")?.focus({ preventScroll: true });
  const behavior = comportementDefilement();
  conteneurs.forEach((position, c) => c.isConnected && c.scrollTo({ ...position, behavior }));
  window.scrollTo({ top: haut, behavior });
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
export function remonterPuis(suite: () => void): () => void {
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
