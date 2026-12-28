"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { ChevronDown, ListFilter } from "lucide-react";

/** Panneau flottant ouvert : un clic ailleurs ou Échap le ferme (Échap rend le focus à son bouton). */
export function useFermeture(zone: RefObject<HTMLElement | null>, bouton: RefObject<HTMLButtonElement | null>, ouvert: boolean, fermer: () => void) {
  useEffect(() => {
    if (!ouvert) return;
    const clic = (e: PointerEvent) => {
      if (!zone.current?.contains(e.target as Node)) fermer();
    };
    const touche = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      fermer();
      bouton.current?.focus();
    };
    document.addEventListener("pointerdown", clic);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("pointerdown", clic);
      document.removeEventListener("keydown", touche);
    };
  });
}

/** Liste déroulante à cases des catégories affichées à l'écran : import et export en masse, tableau de bord RH. */
export function FiltreCategories({ options, affichees, changer }: { options: readonly { valeur: string; libelle: string }[]; affichees: readonly string[]; changer: (v: string[]) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  useFermeture(ref, bouton, ouvert, () => setOuvert(false));
  const nombre = options.filter((o) => affichees.includes(o.valeur)).length;
  return (
    <div ref={ref} className="relative text-sm">
      <button
        ref={bouton}
        type="button"
        aria-expanded={ouvert}
        aria-controls={ouvert ? "filtre-categories" : undefined}
        onClick={() => setOuvert(!ouvert)}
        className="flex h-full min-h-10 w-full items-center gap-2 rounded-xl border border-bord-champ px-3 text-left font-medium hover:bg-surface-2"
      >
        <ListFilter size={16} className="shrink-0 text-texte-2" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{nombre === options.length ? "Toutes les catégories" : `Catégories (${nombre}/${options.length})`}</span>
        <ChevronDown size={16} className={`shrink-0 text-texte-2 transition-transform ${ouvert ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {ouvert && (
        <div
          id="filtre-categories"
          role="group"
          aria-label="Catégories affichées"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border border-bord-champ bg-surface-2 p-1.5 shadow-[0_12px_32px_rgb(5_8_22/0.4)]"
        >
          {options.map((o) => (
            <label key={o.valeur} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-surface">
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-accent"
                checked={affichees.includes(o.valeur)}
                onChange={(e) => changer(options.map((x) => x.valeur).filter((v) => (v === o.valeur ? e.target.checked : affichees.includes(v))))}
              />
              <span className="min-w-0">{o.libelle}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
