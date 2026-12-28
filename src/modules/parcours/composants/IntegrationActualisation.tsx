"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const DELAI_MS = 15_000;

/** Relit la checklist au retour sur l'onglet du navigateur, puis toutes les 15 s tant qu'il est visible : RH et salarié voient la même chose. */
export function IntegrationActualisation() {
  const router = useRouter();
  useEffect(() => {
    const relire = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const minuterie = setInterval(relire, DELAI_MS);
    document.addEventListener("visibilitychange", relire);
    return () => {
      clearInterval(minuterie);
      document.removeEventListener("visibilitychange", relire);
    };
  }, [router]);
  return null;
}
