import { revenirAuDepart, type Ouvrir } from "@/core/visiteGuidee/defilement";
import type { EtapeParcours } from "../donnees/fichesUtilisation";

/**
 * État de la visite guidée de l'ADP, hors de React : les étapes se trouvent sur plusieurs pages, et le parcours doit survivre
 * au changement d'onglet. Il est perdu au rechargement complet, ou si l'on quitte l'écran.
 */
/** `etapes` est figée au lancement (le compteur ne varie plus) ; `sens` : dernier déplacement, 1 en avant, -1 en arrière. */
export type Parcours = { etapes: EtapeParcours[]; n: number; sens: 1 | -1 };
let parcours: Parcours | null = null;
const abonnes = new Set<() => void>();

export const lire = () => parcours;
export const lireServeur = () => null;
export function definir(p: Parcours | null) {
  parcours = p;
  abonnes.forEach((f) => f());
}
/** Fin voulue par l'utilisateur : l'onglet de départ est rouvert, et l'écran revient où il était au lancement. */
export function terminer(ouvrir: Ouvrir) {
  definir(null);
  revenirAuDepart(ouvrir);
}
export function abonner(f: () => void) {
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
  };
}
/** Lecture seule : un écran ouvert par la visite ne doit rien enregistrer à l'affichage (voir `AcquitterLecture`). */
export const visiteEnCours = () => parcours !== null;
