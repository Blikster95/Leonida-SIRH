"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { decalerMois, libelleMois } from "../../donnees/calendrier";
import { lienEspace, type Filtres as TFiltres, type Vue } from "./liens";

/** Sélecteur de mois (précédent / suivant / choix direct) et filtre par service, reflétés dans l'URL. `sansMois` : service seul. */
export function Filtres({
  vue,
  filtres,
  services,
  libelles,
  sansMois = false,
}: {
  vue: Vue;
  filtres: TFiltres;
  services: string[];
  libelles: Record<string, string>;
  sansMois?: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const aller = (f: Partial<TFiltres>) => router.push(lienEspace(vue, { ...filtres, ...f }), { scroll: false });

  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
      {!sansMois && <div>
        <span id={`${id}-mois`} className="mb-1.5 block text-xs text-texte-2">
          Mois
        </span>
        <div role="group" aria-labelledby={`${id}-mois`} className="flex items-center gap-1">
          <Link
            href={lienEspace(vue, { ...filtres, mois: decalerMois(filtres.mois, -1) })}
            scroll={false}
            aria-label="Mois précédent"
            className="grid size-9 place-items-center rounded-lg border border-bord-champ text-texte-2 hover:text-texte"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </Link>
          <input
            type="month"
            aria-label="Choisir le mois"
            value={filtres.mois}
            onChange={(e) => e.target.value && aller({ mois: e.target.value })}
            className="h-9 rounded-lg border border-bord-champ bg-fond px-3 text-sm"
          />
          <Link
            href={lienEspace(vue, { ...filtres, mois: decalerMois(filtres.mois, 1) })}
            scroll={false}
            aria-label="Mois suivant"
            className="grid size-9 place-items-center rounded-lg border border-bord-champ text-texte-2 hover:text-texte"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
          <span className="ml-2 font-titre text-base font-medium first-letter:uppercase">{libelleMois(filtres.mois)}</span>
        </div>
      </div>}
      <div>
        <label htmlFor={`${id}-service`} className="mb-1.5 block text-xs text-texte-2">
          Service
        </label>
        <select
          id={`${id}-service`}
          value={filtres.service ?? ""}
          onChange={(e) => aller({ service: e.target.value || null })}
          className="h-9 rounded-lg border border-bord-champ bg-fond px-3 text-sm"
        >
          <option value="">Tous les services</option>
          {services.map((s) => (
            <option key={s} value={s}>
              {libelles[s] ?? s}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
