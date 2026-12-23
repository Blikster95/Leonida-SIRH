import { revenirAuDepart, type Ouvrir } from "@/core/visiteGuidee/defilement";
import type { EtapeParcours } from "../donnees/fichesUtilisation";

/**
 * État de la visite guidée de la Communication, hors de React : les étapes se trouvent sur plusieurs écrans, et le parcours doit
 * survivre au changement d'onglet. Il est perdu au rechargement complet, ou si l'on quitte le module.
 */
/**
 * `etapes` est figée au lancement (le compteur ne varie plus) ; `sens` : dernier déplacement, 1 en avant, -1 en arrière ;
 * `depart` : écran du lancement, rouvert avec les mêmes filtres si la visite y repasse.
 */
export type Parcours = { etapes: EtapeParcours[]; n: number; sens: 1 | -1; depart: { page: string; adresse: string } };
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

/** Adresse d'un écran ouvert par la visite : `visite=1` le fait afficher sans rien enregistrer (voir `SuiviDocuments`, dans l'ADP). */
export function adresseVisite(adresse: string): string {
  const url = new URL(adresse, window.location.origin);
  url.searchParams.set("visite", "1");
  return `${url.pathname}${url.search}`;
}

/**
 * Saisie que quitter l'écran effacerait : motif d'un refus en cours de rédaction (`data-saisie-en-cours`, posé par les listes de
 * documents). La réponse à un ticket n'est pas concernée : depuis le détail d'un ticket, la visite reste sur place.
 */
export const saisieEnCours = () => document.querySelector("[data-saisie-en-cours]") !== null;
