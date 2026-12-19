"use client";

import { useState, useTransition } from "react";
import { BellRing } from "lucide-react";
import { relancerEvaluateur } from "../donnees/actions";
import type { EtatAction } from "../donnees/types";
import { Retour } from "./commun";

/** Relance un évaluateur ; après l'envoi, la confirmation remplace le bouton pour éviter les doublons. */
export function BoutonRelancer({ campagne, evaluateur, nom }: { campagne: number; evaluateur: number; nom: string }) {
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, demarrer] = useTransition();
  if (etat?.ok) return <Retour etat={etat} />;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Retour etat={etat} />
      <button
        type="button"
        disabled={enCours}
        onClick={() => demarrer(async () => setEtat(await relancerEvaluateur(campagne, evaluateur)))}
        aria-label={`Relancer ${nom}`}
        className="inline-flex h-9 items-center gap-2 rounded-xl border border-bord-champ px-3 text-sm hover:bg-surface-2 disabled:opacity-50"
      >
        <BellRing size={16} aria-hidden="true" className="text-alerte" />
        {enCours ? "Envoi…" : "Relancer"}
      </button>
    </div>
  );
}
