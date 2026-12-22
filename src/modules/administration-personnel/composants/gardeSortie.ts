"use client";

import { useEffect, useRef } from "react";

/** Navigation interceptée, à reprendre si l'utilisateur quitte sans enregistrer. */
export type SuiteSortie = { type: "lien"; href: string } | { type: "formulaire"; formulaire: HTMLFormElement };

/**
 * Garde de sortie (même règle que « Contrat ») : tant que `actif`, tout lien ou formulaire hors de `zone`
 * (menu, « Précédent », messagerie, déconnexion) est intercepté et confié à `demander` ; fermer l'onglet
 * déclenche l'alerte du navigateur. La recherche de l'ADP est libre : seule l'ouverture du salarié trouvé est interceptée. `ignorer()` laisse passer la prochaine navigation (sortie confirmée).
 */
export function useGardeSortie(actif: boolean, zone: string, demander: (s: SuiteSortie) => void) {
  const passe = useRef(false);
  const rappel = useRef(demander);
  useEffect(() => {
    rappel.current = demander;
  });
  useEffect(() => {
    if (!actif) return;
    passe.current = false;
    const clic = (e: MouseEvent) => {
      if (passe.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname + url.search === location.pathname + location.search) return;
      e.preventDefault();
      e.stopPropagation();
      rappel.current({ type: "lien", href: url.pathname + url.search + url.hash });
    };
    const envoi = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      if (passe.current || f.closest(zone) || f.closest("[data-recherche-adp]")) return;
      e.preventDefault();
      e.stopPropagation();
      rappel.current({ type: "formulaire", formulaire: f });
    };
    const quitter = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("click", clic, true);
    window.addEventListener("submit", envoi, true);
    window.addEventListener("beforeunload", quitter);
    return () => {
      window.removeEventListener("click", clic, true);
      window.removeEventListener("submit", envoi, true);
      window.removeEventListener("beforeunload", quitter);
    };
  }, [actif, zone]);
  return {
    ignorer: () => {
      passe.current = true;
    },
  };
}
