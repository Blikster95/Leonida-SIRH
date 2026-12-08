"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * L1-02 : la liste suit les ouvertures et retraits faits par les RH sans recharger la page.
 * Relit les données serveur toutes les `secondes` (onglet visible seulement) et au retour sur l'onglet.
 */
export function RafraichissementAuto({ secondes = 15 }: { secondes?: number }) {
  const router = useRouter();
  useEffect(() => {
    const rafraichir = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const minuterie = window.setInterval(rafraichir, secondes * 1000);
    document.addEventListener("visibilitychange", rafraichir);
    window.addEventListener("focus", rafraichir);
    return () => {
      window.clearInterval(minuterie);
      document.removeEventListener("visibilitychange", rafraichir);
      window.removeEventListener("focus", rafraichir);
    };
  }, [router, secondes]);
  return null;
}
