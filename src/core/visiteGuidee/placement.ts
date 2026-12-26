/**
 * Emplacement de la bulle d'une visite guidée et de la surbrillance du bloc montré, commun à toutes les visites (navigateur
 * uniquement). Objectif : ne jamais couvrir le bloc expliqué, en particulier les champs d'un formulaire.
 */
export type Cadre = { x: number; y: number; l: number; h: number };
export type Bulle = { top: number; left: number; width: number };
type Taille = { l: number; h: number };

/** Débord de la surbrillance autour du bloc. */
export const MARGE = 8;
/** Espace entre la surbrillance et la bulle. */
const ECART = 12;
/** Distance minimale entre la bulle et le bord de l'écran. */
export const BORD = 16;
/** Hauteur minimale surlignée d'un bloc trop grand pour l'écran ; en dessous, la bulle recouvre le bloc. */
const CADRE_MIN = 96;
/** Largeur de la bulle (24rem), et largeur sous laquelle son texte devient trop étroit pour être lu à côté d'un bloc. */
const LARGEUR = 384;
const LARGEUR_MIN = 256;
/** Part de l'écran à partir de laquelle un bloc (formulaire, tableau) est « grand » : sa bulle va d'abord sur le côté. */
const GRAND = 0.35;

export const borner = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)));

const pleineLargeur = (f: Taille) => Math.min(LARGEUR, f.l - 2 * BORD);

/** Bulle au centre de l'écran : étape sans bloc, ou bloc pas encore affiché. */
export function centrer(hBulle: number, f: Taille): Bulle {
  const width = pleineLargeur(f);
  return { width, top: Math.max(BORD, (f.h - hBulle) / 2), left: Math.max(BORD, (f.l - width) / 2) };
}

const estGrand = (hauteur: number, f: Taille) => hauteur > f.h * GRAND;

/** Place à droite, sinon à gauche du bloc (par-dessus le menu), quitte à resserrer la bulle ; null si les deux côtés sont trop étroits. */
function surLeCote(r: { x: number; width: number }, f: Taille): { left: number; width: number } | null {
  const debutDroite = r.x + r.width + MARGE + ECART;
  const finGauche = r.x - MARGE - ECART;
  const droite = f.l - BORD - debutDroite;
  const gauche = finGauche - BORD;
  const pleine = pleineLargeur(f);
  const width = Math.floor(Math.min(pleine, Math.max(droite, gauche)));
  if (width < Math.min(pleine, LARGEUR_MIN)) return null;
  return { width, left: droite >= width ? debutDroite : finGauche - width };
}

/** Bulle sur le côté : grand bloc, ou bloc qui ne tient pas à l'écran avec sa bulle. Ne dépend que des tailles, jamais du défilement. */
function coteChoisi(r: DOMRect, hBulle: number, f: Taille, haut: number) {
  const tientAvecSaBulle = r.height + 2 * MARGE + ECART + hBulle <= f.h - haut - 2 * BORD;
  return estGrand(r.height, f) || !tientAvecSaBulle ? surLeCote(r, f) : null;
}

/** Bas de la barre supérieure fixe, qui masque le haut de la page (plus bas en mode proxy). */
export const basBarre = () =>
  Math.max(0, document.querySelector('[data-tour="alertes-messagerie"]')?.closest(".sticky")?.getBoundingClientRect().bottom ?? 0);

/** Défilement qui montre le bloc et sa bulle : l'ensemble centré s'il tient à l'écran, sinon le haut du bloc sous la barre. */
export function destination(r: DOMRect, hBulle: number, haut: number): number {
  const page = document.documentElement;
  const f = { l: page.clientWidth, h: page.clientHeight };
  const bloc = r.height + 2 * MARGE;
  const ensemble = coteChoisi(r, hBulle, f, haut) ? Math.max(bloc, hBulle) : bloc + ECART + hBulle;
  const libre = Math.max(0, f.h - BORD - (haut + BORD) - ensemble);
  const y = r.y + window.scrollY - MARGE - haut - BORD - libre / 2;
  return Math.round(borner(y, 0, page.scrollHeight - f.h));
}

/**
 * Bulle et surbrillance d'un bloc. Grand bloc : sur le côté. Sinon sous le bloc, au-dessus, sur le côté, ou en dernier recours
 * (téléphone) en bas de l'écran : la surbrillance s'arrête alors au-dessus de la bulle, qui ne cache pas la zone montrée.
 */
export function placer(r: DOMRect, hBulle: number, f: Taille, haut: number): { bulle: Bulle; cadre: Cadre | null } {
  const basMax = f.h - hBulle - BORD;
  const dessous = r.bottom + MARGE + ECART;
  const dessus = r.y - MARGE - ECART - hBulle;
  const vertical = dessous >= BORD && dessous <= basMax ? dessous : dessus >= BORD && dessus <= basMax ? dessus : null;
  const cote = coteChoisi(r, hBulle, f, haut) ?? (vertical === null ? surLeCote(r, f) : null);
  const width = cote?.width ?? pleineLargeur(f);
  const bulle: Bulle = cote
    ? { ...cote, top: borner(Math.max(r.y - MARGE, haut + BORD), BORD, basMax) }
    : {
        width,
        top: vertical ?? Math.max(BORD, basMax),
        left: borner(vertical === null ? r.x + r.width - width - BORD : r.x + r.width / 2 - width / 2, BORD, f.l - width - BORD),
      };
  // Bloc plus haut que l'écran : la surbrillance ne passe pas sous la barre supérieure.
  const y = cote || vertical === null ? Math.max(r.y - MARGE, haut) : r.y - MARGE;
  const bas = r.bottom + MARGE;
  const limite = bulle.top - ECART;
  const h = (!cote && vertical === null && limite - y >= CADRE_MIN ? Math.min(bas, limite) : bas) - y;
  return { bulle, cadre: h > 0 ? { x: r.x - MARGE, y, l: r.width + 2 * MARGE, h } : null };
}

/** Pendant le défilement (`reste` pixels à parcourir) : bulle déjà à son emplacement final, surbrillance calée sur le bloc. */
export function placerEnRoute(r: DOMRect, reste: number, hBulle: number, f: Taille, haut: number) {
  const { bulle, cadre } = placer(new DOMRect(r.x, r.y - reste, r.width, r.height), hBulle, f, haut);
  return { bulle, cadre: cadre && { ...cadre, y: cadre.y + reste } };
}
