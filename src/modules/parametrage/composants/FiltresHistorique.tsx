"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { LoaderCircle, Search } from "lucide-react";
import { SECTIONS_HISTORIQUE } from "../donnees/types";
import { CHAMP } from "./commun";

/** Filtre par section et recherche rapide (après 300 ms sans frappe) : l'URL porte le filtre, la page repart à 1. */
export function FiltresHistorique({ section, q }: { section: string; q: string }) {
  const router = useRouter();
  const chemin = usePathname();
  const [texte, setTexte] = useState(q);
  const [enCours, demarrer] = useTransition();
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);

  const appliquer = (s: string, t: string) => {
    const p = new URLSearchParams({ onglet: "historique" });
    if (s) p.set("section", s);
    if (t.trim()) p.set("q", t.trim());
    demarrer(() => router.replace(`${chemin}?${p}`, { scroll: false }));
  };
  useEffect(() => () => {
    if (minuteur.current) clearTimeout(minuteur.current);
  }, []);

  return (
    <div data-tour="param-historique-filtres" className="mb-4 grid gap-3 sm:grid-cols-[16rem_1fr]">
      <label className="block">
        <span className="sr-only">Section</span>
        <select value={section} onChange={(e) => appliquer(e.target.value, texte)} className={CHAMP} aria-label="Filtrer par section">
          <option value="">Toutes les sections</option>
          {SECTIONS_HISTORIQUE.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label className="relative block">
        <span className="sr-only">Rechercher dans l&apos;historique</span>
        <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texte-2" />
        <input
          type="search"
          value={texte}
          maxLength={100}
          placeholder="Rechercher (libellé, auteur, action…)"
          onChange={(e) => {
            const t = e.target.value;
            setTexte(t);
            if (minuteur.current) clearTimeout(minuteur.current);
            minuteur.current = setTimeout(() => appliquer(section, t), 300);
          }}
          className={`${CHAMP} pl-9`}
        />
        {enCours && <LoaderCircle size={16} aria-hidden="true" className="absolute top-1/2 right-3 -translate-y-1/2 animate-spin text-texte-2" />}
      </label>
    </div>
  );
}
