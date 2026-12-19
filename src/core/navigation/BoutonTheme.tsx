"use client";

import { useEffect } from "react";
import { appliquerTheme, CLE_THEME, lireTheme } from "./theme";

/** Icône fusionnée : moitié soleil, moitié lune. */
export function BoutonTheme({ className = "" }: { className?: string }) {
  // Les autres fenêtres ouvertes suivent le changement.
  useEffect(() => {
    const suivre = (e: StorageEvent) => {
      if (e.key === CLE_THEME) appliquerTheme(e.newValue === "clair" ? "clair" : "sombre");
    };
    window.addEventListener("storage", suivre);
    return () => window.removeEventListener("storage", suivre);
  }, []);

  const basculer = () => {
    const theme = lireTheme() === "clair" ? "sombre" : "clair";
    appliquerTheme(theme);
    try {
      localStorage.setItem(CLE_THEME, theme);
    } catch {
      // Stockage bloqué par le navigateur : le thème vaut pour cette page.
    }
  };

  return (
    <button
      type="button"
      data-tour="theme"
      onClick={basculer}
      aria-label="Basculer entre le mode clair et le mode sombre"
      title="Mode clair / mode sombre"
      className={`grid size-10 place-items-center rounded-xl border border-bord-champ bg-surface text-texte hover:bg-surface-2 ${className}`}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {/* Soleil, à gauche */}
        <path d="M12 7a5 5 0 0 0 0 10" />
        <path d="M12 1.5v2M12 20.5v2M4.6 4.6 6 6M4.6 19.4 6 18M1.5 12h2" />
        {/* Lune, à droite */}
        <path d="M12 7a5.6 5.6 0 0 0 5 8.6A5.6 5.6 0 0 1 12 17Z" fill="currentColor" />
        <path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5 8.5 8.5 0 0 1-8.5 8.5" />
      </svg>
    </button>
  );
}
