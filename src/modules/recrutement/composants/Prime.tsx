"use client";

import { useEffect, useId, useState } from "react";
import { formaterEuros } from "../donnees/types";

/**
 * Point d'interrogation entouré qui affiche un message au survol ou au focus (clavier).
 * Conforme RGAA 13.9 / WCAG 1.4.13 : le message reste affiché tant que la souris est dessus,
 * et Échap le ferme.
 */
export function InfoBulle({ texte, libelle = "Point d’attention", className = "" }: { texte: string; libelle?: string; className?: string }) {
  const id = useId();
  const [ouverte, setOuverte] = useState(false);
  useEffect(() => {
    if (!ouverte) return;
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setOuverte(false);
    document.addEventListener("keydown", echap);
    return () => document.removeEventListener("keydown", echap);
  }, [ouverte]);

  return (
    <span className={`relative z-10 inline-flex ${className}`} onMouseEnter={() => setOuverte(true)} onMouseLeave={() => setOuverte(false)}>
      <button
        type="button"
        aria-label={libelle}
        aria-describedby={id}
        onFocus={() => setOuverte(true)}
        onBlur={() => setOuverte(false)}
        onClick={() => setOuverte((o) => !o)}
        className="inline-flex size-5 items-center justify-center rounded-full border border-texte-2 text-[11px] leading-none font-semibold text-texte-2 hover:border-accent hover:text-accent"
      >
        ?
      </button>
      <span
        id={id}
        role="tooltip"
        className={`absolute top-full right-0 z-20 mt-2 w-64 rounded-xl border border-bord bg-surface-2 p-3 text-left text-xs font-normal text-texte shadow-lg ${ouverte ? "" : "sr-only"}`}
      >
        {texte}
      </span>
    </span>
  );
}

/** Rappel du montant de la prime, mis en valeur aux couleurs de la charte, avec la mention en info-bulle. */
export function MontantPrime({ montant, mention, posteManager = false }: { montant: number; mention: string; posteManager?: boolean }) {
  const somme = formaterEuros(montant);
  return (
    <div className="shrink-0 text-right">
      <div className="flex items-center justify-end gap-1.5">
        <span className="sr-only">Prime de cooptation :</span>
        <span className="bg-[linear-gradient(90deg,#9db0ff,#da4ec6,#fe6b8f)] bg-clip-text font-titre text-2xl leading-none font-bold whitespace-nowrap text-transparent forced-colors:bg-none forced-colors:text-[CanvasText] [[data-theme=clair]_&]:bg-[linear-gradient(90deg,#3b5ccd,#6647c1,#da4ec6)]">
          {somme}
        </span>
        <InfoBulle texte={`Prime de cooptation${posteManager ? " (poste de manager)" : ""} : ${somme} pour vous et ${somme} pour la personne cooptée. ${mention}`} />
      </div>
      <p className="mt-1 ml-auto max-w-[7.5rem] text-[11px] leading-tight text-texte-2">pour vous et la personne cooptée</p>
    </div>
  );
}
