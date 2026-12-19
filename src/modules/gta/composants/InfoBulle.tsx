"use client";

import { useId, useState } from "react";
import { Info } from "lucide-react";

/**
 * Info-bulle discrète : survol ou clic (qui la garde ouverte) ; Échap ou la perte du focus la ferme.
 * Elle s'aligne sur le parent positionné le plus proche (la carte), sous lequel elle s'affiche.
 */
export function InfoBulle({ libelle, children }: { libelle: string; children: React.ReactNode }) {
  const id = useId();
  const [survol, setSurvol] = useState(false);
  const [epinglee, setEpinglee] = useState(false);
  const ouverte = survol || epinglee;
  return (
    <div onMouseEnter={() => setSurvol(true)} onMouseLeave={() => setSurvol(false)} className="shrink-0">
      <button
        type="button"
        aria-label={libelle}
        aria-expanded={ouverte}
        aria-controls={id}
        onClick={() => setEpinglee((e) => !e)}
        onBlur={() => setEpinglee(false)}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          setEpinglee(false);
          setSurvol(false);
        }}
        className="grid size-6 place-items-center rounded-md text-texte-2 hover:bg-surface-2 hover:text-texte"
      >
        <Info size={14} aria-hidden="true" />
      </button>
      <div id={id} hidden={!ouverte} className="absolute inset-x-0 top-full z-20 pt-1.5">
        <div className="space-y-2 rounded-xl border border-bord-champ bg-surface-2 p-3 shadow-[0_16px_40px_rgb(5_8_22/0.35)]">{children}</div>
      </div>
    </div>
  );
}
