"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { comportementDefilement } from "@/core/visiteGuidee/defilement";

/**
 * Barre d'onglets sur une seule ligne, quelle que soit la largeur de l'écran. Quand elle déborde, un fondu et une flèche signalent
 * les onglets masqués de chaque côté, et l'onglet actif (`aria-current="page"`) est ramené à l'écran.
 * S'utilise à la place de `<nav>`, avec une liste `flex min-w-max` à l'intérieur.
 */
export function DefilementOnglets({ children, className = "", ...nav }: ComponentProps<"nav">) {
  const piste = useRef<HTMLDivElement>(null);
  const dernierActif = useRef<string | null>(null);
  const [masques, setMasques] = useState({ avant: false, apres: false });

  useEffect(() => {
    const p = piste.current;
    if (!p) return;
    const mesurer = () => {
      const avant = p.scrollLeft > 1;
      const apres = p.scrollLeft + p.clientWidth < p.scrollWidth - 1;
      setMasques((m) => (m.avant === avant && m.apres === apres ? m : { avant, apres }));
    };
    // Largeur de la barre ou de son contenu (compteur ajouté, police chargée) : l'observateur mesure aussi une première fois.
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(p);
    if (p.firstElementChild) observateur.observe(p.firstElementChild);
    p.addEventListener("scroll", mesurer, { passive: true });
    return () => {
      observateur.disconnect();
      p.removeEventListener("scroll", mesurer);
    };
  }, []);

  // À chaque rendu, mais sans effet tant que l'onglet actif est le même : un défilement de l'utilisateur n'est jamais annulé.
  useEffect(() => {
    const p = piste.current;
    const actif = p?.querySelector<HTMLElement>('[aria-current="page"]');
    const cle = actif?.getAttribute("href") ?? null;
    if (!p || !actif || cle === dernierActif.current) return;
    const premier = dernierActif.current === null;
    dernierActif.current = cle;
    const a = actif.getBoundingClientRect();
    const b = p.getBoundingClientRect();
    p.scrollTo({ left: p.scrollLeft + a.left - b.left - (b.width - a.width) / 2, behavior: premier ? "instant" : comportementDefilement() });
  });

  const defiler = (sens: 1 | -1) => piste.current?.scrollBy({ left: sens * piste.current.clientWidth * 0.6, behavior: comportementDefilement() });

  return (
    <nav {...nav} className={`relative -mx-4 ${className}`}>
      <div ref={piste} className="overflow-x-auto px-4 pb-px [scrollbar-width:none]">
        {children}
      </div>
      {masques.avant && <Fleche sens={-1} onClick={() => defiler(-1)} />}
      {masques.apres && <Fleche sens={1} onClick={() => defiler(1)} />}
    </nav>
  );
}

/** Repère visuel et raccourci de souris : au clavier, la tabulation fait déjà défiler la barre jusqu'à l'onglet visé. */
function Fleche({ sens, onClick }: { sens: 1 | -1; onClick: () => void }) {
  const Icone = sens === 1 ? ChevronRight : ChevronLeft;
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 bottom-px flex w-16 items-center from-fond from-50% to-transparent ${
        sens === 1 ? "right-0 justify-end bg-linear-to-l" : "left-0 justify-start bg-linear-to-r"
      }`}
    >
      <button
        type="button"
        tabIndex={-1}
        onClick={onClick}
        className="pointer-events-auto grid size-8 place-items-center rounded-lg border border-bord bg-surface text-texte-2 hover:border-bord-champ hover:text-texte"
      >
        <Icone size={16} />
      </button>
    </div>
  );
}
