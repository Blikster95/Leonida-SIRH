"use client";

import { useActionState, useId, useState } from "react";
import { AlertTriangle, Check, X } from "lucide-react";
import { accepterAnnulation, refuserAnnulation } from "../../donnees/actionsAnnulation";
import { MAX_MOTIF_ANNULATION, type EtatAction } from "../../donnees/types";
import { puis, surSoumission } from "../soumission";

/** « Accepter l'annulation » (recrédite le compteur) et « Refuser l'annulation » (motif facultatif, saisi sur place). */
export function ActionsAnnulation({
  id,
  resume,
  partielle,
  onFait,
}: {
  id: number;
  resume: string;
  partielle: boolean;
  onFait?: (message: string) => void;
}) {
  const [etatAccepter, accepter, acceptation] = useActionState<EtatAction, FormData>(puis(accepterAnnulation, onFait), null);
  const [etatRefuser, refuser, refus] = useActionState<EtatAction, FormData>(puis(refuserAnnulation, onFait), null);
  const [saisie, setSaisie] = useState(false);
  const idMotif = useId();
  const enCours = acceptation || refus;
  const erreur = [etatAccepter, etatRefuser].find((e) => e && !e.ok);

  return (
    <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:items-end">
      <div className="flex flex-wrap gap-2 sm:justify-end">
        <form onSubmit={surSoumission(accepter)}>
          <input type="hidden" name="id" value={id} />
          <button
            type="submit"
            disabled={enCours}
            aria-label={`Accepter l'annulation : ${resume}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#2ee6a6]/60 bg-[#2ee6a6]/15 px-3 text-sm font-medium text-texte hover:bg-[#2ee6a6]/25 disabled:opacity-50"
          >
            <Check size={16} aria-hidden="true" />
            {acceptation ? "Annulation…" : "Accepter l’annulation"}
          </button>
        </form>
        <button
          type="button"
          disabled={enCours}
          aria-expanded={saisie}
          onClick={() => setSaisie((s) => !s)}
          aria-label={`Refuser l'annulation : ${resume}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#ff4d6d]/60 bg-[#ff4d6d]/10 px-3 text-sm font-medium text-texte hover:bg-[#ff4d6d]/20 disabled:opacity-50"
        >
          <X size={16} aria-hidden="true" />
          Refuser l’annulation
        </button>
      </div>
      {saisie && (
        <form onSubmit={surSoumission(refuser)} className="w-full space-y-2 rounded-xl border border-bord bg-surface-2/60 p-3 sm:w-80">
          <input type="hidden" name="id" value={id} />
          <label htmlFor={idMotif} className="block text-xs font-medium">
            Motif du refus (facultatif)
          </label>
          <textarea
            id={idMotif}
            name="motif"
            rows={2}
            autoFocus
            maxLength={MAX_MOTIF_ANNULATION}
            className="w-full rounded-lg border border-bord-champ bg-fond px-3 py-2 text-sm"
          />
          <p className="text-xs text-texte-2">
            {partielle ? "Tous les jours restent validés" : "La demande reste validée"}, sans effet sur le compteur. Le salarié est prévenu.
          </p>
          <div className="flex justify-end">
            <button type="submit" disabled={enCours} className="h-9 rounded-lg bg-[#ff4d6d] px-4 text-sm font-medium text-white disabled:opacity-50">
              {refus ? "Envoi…" : "Confirmer le refus"}
            </button>
          </div>
        </form>
      )}
      {erreur && !erreur.ok && (
        <p role="alert" className="flex max-w-sm items-start gap-1.5 text-sm text-erreur">
          <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          {erreur.erreur}
        </p>
      )}
    </div>
  );
}
