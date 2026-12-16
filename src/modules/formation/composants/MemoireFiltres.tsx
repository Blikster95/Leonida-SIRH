"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const CLE = "formation.catalogue.filtres";
const PARAMS = ["q", "theme", "certifiante", "origine", "modalite", "duree", "competence", "famille", "ouverte", "tri", "affichage"];

/**
 * F1-05 : mémorise les filtres et l'affichage du catalogue dans le navigateur, et les restaure à l'arrivée sur le
 * catalogue sans filtre. « Réinitialiser » (`?reinit=1`) efface la mémoire.
 */
export function MemoireFiltres({ courant, reinit }: { courant: string; reinit: boolean }) {
  const router = useRouter();
  useEffect(() => {
    try {
      if (reinit) {
        localStorage.removeItem(CLE);
        router.replace("/formation", { scroll: false });
        return;
      }
      const filtres = new URLSearchParams(courant);
      const utiles = new URLSearchParams([...filtres].filter(([k]) => PARAMS.includes(k)));
      if (utiles.size) localStorage.setItem(CLE, utiles.toString());
      else if (![...filtres.keys()].length) {
        const memo = localStorage.getItem(CLE);
        if (memo) router.replace(`/formation?${memo}`, { scroll: false });
      }
    } catch {
      // Stockage indisponible (navigation privée) : les filtres restent dans l'adresse.
    }
  }, [courant, reinit, router]);
  return null;
}
