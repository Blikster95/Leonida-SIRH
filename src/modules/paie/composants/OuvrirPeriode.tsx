"use client";

import { startTransition, useActionState } from "react";
import { CalendarPlus } from "lucide-react";
import { ouvrirPeriode } from "../donnees/actions";
import { ANNEES_PERIODE, type EtatAction } from "../donnees/types";
import { BOUTON, CHAMP, Retour } from "./commun";

const MOIS = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat("fr-FR", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, i, 1))),
);

/** Ouvre une période de paie ; `propose` : mois présélectionné. */
export function OuvrirPeriode({ propose }: { propose: { annee: number; mois: number } }) {
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(ouvrirPeriode, null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        startTransition(() => envoyer(f));
      }}
      className="flex flex-wrap items-end gap-2"
    >
      <label className="text-xs font-medium text-texte-2">
        Mois
        <select name="mois" defaultValue={propose.mois} className={`${CHAMP} mt-1 block capitalize`}>
          {MOIS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs font-medium text-texte-2">
        Année
        <input
          name="annee"
          type="number"
          required
          min={ANNEES_PERIODE.min}
          max={ANNEES_PERIODE.max}
          defaultValue={propose.annee}
          className={`${CHAMP} mt-1 block w-24 tabular-nums`}
        />
      </label>
      <button type="submit" disabled={enCours} className={BOUTON}>
        <CalendarPlus size={16} aria-hidden="true" />
        {enCours ? "Ouverture…" : "Ouvrir la période"}
      </button>
      <Retour etat={etat} />
    </form>
  );
}
