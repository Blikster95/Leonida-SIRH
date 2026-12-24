"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Un retour sur l'onglet déclenche à la fois `visibilitychange` et `focus` : un seul rafraîchissement dans ce délai. */
const ECART_RETOUR_MS = 5_000;

/**
 * L1-02 : la liste suit les ouvertures et retraits faits par les RH sans recharger la page.
 * Relit les données serveur toutes les `secondes` et au retour sur l'onglet ou la fenêtre.
 * Onglet masqué : la minuterie est arrêtée, aucune relecture.
 */
export function RafraichissementAuto({ secondes = 60 }: { secondes?: number }) {
  const router = useRouter();
  useEffect(() => {
    let minuterie: number | undefined;
    let dernier = Date.now();
    const arreter = () => {
      window.clearInterval(minuterie);
      minuterie = undefined;
    };
    const rafraichir = () => {
      if (document.visibilityState !== "visible") return;
      dernier = Date.now();
      router.refresh();
    };
    const suivreVisibilite = () => {
      if (document.visibilityState !== "visible") return arreter();
      if (Date.now() - dernier >= ECART_RETOUR_MS) {
        arreter(); // la minuterie repart de ce rafraîchissement
        rafraichir();
      }
      minuterie ??= window.setInterval(rafraichir, secondes * 1000);
    };
    suivreVisibilite();
    document.addEventListener("visibilitychange", suivreVisibilite);
    window.addEventListener("focus", suivreVisibilite);
    return () => {
      arreter();
      document.removeEventListener("visibilitychange", suivreVisibilite);
      window.removeEventListener("focus", suivreVisibilite);
    };
  }, [router, secondes]);
  return null;
}
