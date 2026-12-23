"use client";

import { useActionState, useId, useState } from "react";
import { modifierCycle, type EtatCycle } from "../donnees/actions";
import type { OptionCycle } from "../donnees/libellesCycles";

/** Menu déroulant du cycle de travail, enregistré à la demande (administrateur RH). */
export function FormulaireCycle({ id, actuel, options }: { id: number; actuel: string; options: OptionCycle[] }) {
  const [etat, envoyer, enCours] = useActionState<EtatCycle, FormData>(modifierCycle, null);
  const [choix, setChoix] = useState(actuel);
  const idChamp = useId();
  const modifie = choix !== actuel;

  return (
    <form action={envoyer} data-saisie-en-cours={modifie || undefined} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="id" value={id} />
      <div className="min-w-0 flex-1">
        <label htmlFor={idChamp} className="text-xs text-texte-2">
          Cycle de travail
        </label>
        <select
          id={idChamp}
          name="cycle"
          value={choix}
          onChange={(e) => setChoix(e.target.value)}
          className="mt-1 h-10 w-full rounded-xl border border-bord-champ bg-fond px-3 text-sm"
        >
          {options.map((o) => (
            <option key={o.code} value={o.code}>
              {o.libelle}
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        disabled={!modifie || enCours}
        className="h-10 rounded-xl border border-bord-champ px-4 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {enCours ? "Enregistrement…" : "Enregistrer"}
      </button>
      <p aria-live="polite" className="basis-full text-xs">
        {etat?.erreur && <span className="text-erreur">{etat.erreur}</span>}
        {etat?.ok && !modifie && <span className="text-texte-2">{etat.ok}</span>}
      </p>
    </form>
  );
}
