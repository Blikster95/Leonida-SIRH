"use client";

import { useState } from "react";
import { Clock3 } from "lucide-react";
import { formaterNombre } from "../../donnees/types";
import { CarteVerre } from "../CarteVerre";
import { StylesGraphiques } from "../StylesGraphiques";

export type FamilleRepartition = { cle: string; libelle: string; jours: number };

/** Couleur fixe par famille (ordre catégoriel validé), jamais par rang : un mois vide ne repeint pas les autres. */
const COULEUR: Record<string, string> = {
  cp: "var(--viz-1)",
  rtt: "var(--viz-2)",
  teletravail: "var(--viz-3)",
  absences: "var(--viz-4)",
};

const pourcentage = (x: number, total: number) => (total > 0 ? (x / total) * 100 : 0);
const formaterPct = (p: number) => `${formaterNombre(Math.round(p * 10) / 10)} %`;

/**
 * Répartition du mois sélectionné : barre segmentée des jours posés par grande famille (CP, RTT / JDR,
 * télétravail, arrêts maladie et autres absences), légende avec volume et pourcentage, infobulle au survol
 * ou au focus. Les heures supplémentaires sont en heures : elles s'affichent à côté, hors pourcentage.
 */
export function Repartition({ familles, heuresSup, mois }: { familles: FamilleRepartition[]; heuresSup: number; mois: string }) {
  const [survol, setSurvol] = useState<string | null>(null);
  const total = familles.reduce((t, f) => t + f.jours, 0);
  const visibles = familles.filter((f) => f.jours > 0);
  const actif = visibles.find((f) => f.cle === survol) ?? null;

  return (
    <CarteVerre as="section" aria-labelledby="titre-repartition" className="gta-viz p-5">
      <StylesGraphiques />
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id="titre-repartition" className="font-titre text-base font-semibold">
          Répartition du mois
        </h3>
        <p className="text-sm text-texte-2">
          <span className="font-titre text-xl font-semibold text-texte tabular-nums">{formaterNombre(total)}</span> j ouvrés
          posés en {mois}
        </p>
      </div>

      {total === 0 ? (
        <p className="mt-4 text-sm text-texte-2">Aucune absence ni télétravail validé sur ce mois.</p>
      ) : (
        <div className="relative mt-4">
          {/* Infobulle au-dessus du segment survolé (ou ciblé au clavier). */}
          {actif && (
            <div
              role="tooltip"
              id="infobulle-repartition"
              className="pointer-events-none absolute bottom-full z-10 mb-2 -translate-x-1/2 rounded-lg border border-bord bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-lg"
              style={{ left: `${milieu(visibles, actif.cle, total)}%` }}
            >
              <p className="flex items-center gap-1.5 font-medium text-texte">
                <Pastille couleur={COULEUR[actif.cle]} />
                {actif.libelle}
              </p>
              <p className="mt-0.5 text-texte-2 tabular-nums">
                {formaterNombre(actif.jours)} j · {formaterPct(pourcentage(actif.jours, total))}
              </p>
            </div>
          )}
          {/* Segments séparés par un filet de 2 px couleur surface ; bords arrondis aux extrémités seulement. */}
          <div className="flex h-4 gap-0.5 overflow-hidden rounded" onMouseLeave={() => setSurvol(null)}>
            {visibles.map((f) => (
              <button
                key={f.cle}
                type="button"
                aria-label={`${f.libelle} : ${formaterNombre(f.jours)} j, ${formaterPct(pourcentage(f.jours, total))}`}
                aria-describedby={survol === f.cle ? "infobulle-repartition" : undefined}
                onMouseEnter={() => setSurvol(f.cle)}
                onFocus={() => setSurvol(f.cle)}
                onBlur={() => setSurvol(null)}
                className="h-full min-w-1 cursor-default transition-opacity focus-visible:outline-offset-1"
                style={{
                  width: `${pourcentage(f.jours, total)}%`,
                  backgroundColor: COULEUR[f.cle],
                  opacity: survol && survol !== f.cle ? 0.45 : 1,
                }}
              />
            ))}
          </div>
        </div>
      )}

      <ul className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {familles.map((f) => (
          <li
            key={f.cle}
            onMouseEnter={() => f.jours > 0 && setSurvol(f.cle)}
            onMouseLeave={() => setSurvol(null)}
            className={`flex items-baseline justify-between gap-3 ${f.jours === 0 ? "text-texte-2" : ""}`}
          >
            <span className="flex items-center gap-2">
              <Pastille couleur={COULEUR[f.cle]} />
              {f.libelle}
            </span>
            <span className="tabular-nums">
              <span className="font-medium">{formaterNombre(f.jours)} j</span>
              <span className="ml-2 inline-block min-w-14 text-right text-xs text-texte-2">
                {formaterPct(pourcentage(f.jours, total))}
              </span>
            </span>
          </li>
        ))}
        <li className="flex items-baseline justify-between gap-3 border-t border-bord pt-2 sm:col-span-2">
          <span className="flex items-center gap-2">
            <Clock3 size={14} aria-hidden="true" className="text-texte-2" />
            Heures supplémentaires
            <span className="text-xs text-texte-2">(en heures, hors répartition)</span>
          </span>
          <span className="font-medium tabular-nums">{formaterNombre(heuresSup)} h</span>
        </li>
      </ul>
    </CarteVerre>
  );
}

function Pastille({ couleur }: { couleur: string }) {
  return <span aria-hidden="true" className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: couleur }} />;
}

/** Position horizontale (en %) du milieu d'un segment, bornée pour que l'infobulle reste dans la carte. */
function milieu(familles: FamilleRepartition[], cle: string, total: number) {
  let debut = 0;
  for (const f of familles) {
    const largeur = pourcentage(f.jours, total);
    if (f.cle === cle) return Math.min(85, Math.max(15, debut + largeur / 2));
    debut += largeur;
  }
  return 50;
}
