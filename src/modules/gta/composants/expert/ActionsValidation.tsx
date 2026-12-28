"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, Check, X } from "lucide-react";
import { refuserDemande, validerDemande } from "../../donnees/actionsExpert";
import type { EtatAction } from "../../donnees/types";
import { puis, surSoumission } from "../soumission";

const MAX_MOTIF = 500;

/**
 * Boutons « Valider » et « Refuser » d'une demande ; le refus passe par une petite modale à motif obligatoire, ou se saisit
 * sous les boutons quand ils sont déjà dans une modale (`surPlace`). `onFait` : appelé après une décision enregistrée.
 */
export function ActionsValidation({
  id,
  resume,
  avecJustificatif = false,
  surPlace = false,
  onFait,
}: {
  id: number;
  resume: string;
  avecJustificatif?: boolean;
  surPlace?: boolean;
  onFait?: (message: string) => void;
}) {
  const [etatValider, valider, validation] = useActionState<EtatAction, FormData>(puis(validerDemande, onFait), null);
  const [etatRefuser, refuser, refus] = useActionState<EtatAction, FormData>(puis(refuserDemande, onFait), null);
  const [motif, setMotif] = useState("");
  const [saisie, setSaisie] = useState(false);
  const dialogue = useRef<HTMLDialogElement>(null);
  const idMotif = useId();
  const enCours = validation || refus;
  const fermerRefus = () => (surPlace ? setSaisie(false) : dialogue.current?.close());

  useEffect(() => {
    if (etatRefuser?.ok) dialogue.current?.close();
  }, [etatRefuser]);

  const erreur = (etatValider && !etatValider.ok && etatValider.erreur) || null;
  const erreurRefus = (etatRefuser && !etatRefuser.ok && etatRefuser.erreur) || null;

  const formulaire = (
    <form onSubmit={surSoumission(refuser)}>
      <input type="hidden" name="id" value={id} />
      <h2 id={`${idMotif}-titre`} className="font-titre text-lg font-semibold">
        Refuser la demande
      </h2>
      {!surPlace && <p className="mt-1 text-sm text-texte-2">{resume}</p>}
      <label htmlFor={idMotif} className="mt-4 block text-sm font-medium">
        Motif du refus (obligatoire)
      </label>
      <textarea
        id={idMotif}
        name="motif"
        rows={4}
        required
        autoFocus={surPlace}
        maxLength={MAX_MOTIF}
        value={motif}
        onChange={(e) => setMotif(e.target.value)}
        className="mt-1.5 w-full rounded-lg border border-bord-champ bg-fond px-3 py-2 text-sm"
      />
      <p className="mt-1 text-xs text-texte-2">Le salarié recevra ce motif dans « Mes échanges ».</p>
      {avecJustificatif && (
        <label className="mt-3 flex items-start gap-2 text-sm">
          <input type="checkbox" name="justificatifRejete" className="mt-0.5 accent-[#ff4d6d]" />
          <span>
            Justificatif rejeté ou manquant
            <span className="block text-xs text-texte-2">Le salarié reçoit une alerte rouge l’invitant à fournir une pièce conforme.</span>
          </span>
        </label>
      )}
      {erreurRefus && (
        <p role="alert" className="mt-3 flex items-start gap-1.5 text-sm text-erreur">
          <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          {erreurRefus}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-3">
        <button
          type="button"
          onClick={fermerRefus}
          className="h-10 rounded-xl px-4 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={motif.trim() === "" || refus}
          className="h-10 rounded-xl bg-[#ff4d6d] px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {refus ? "Envoi…" : "Confirmer le refus"}
        </button>
      </div>
    </form>
  );

  return (
    <div className={`flex w-full flex-col items-stretch gap-2 ${surPlace ? "" : "sm:w-auto sm:items-end"}`}>
      <div className={`flex gap-2 ${surPlace ? "justify-end" : ""}`}>
        <form action={valider}>
          <input type="hidden" name="id" value={id} />
          <button
            type="submit"
            disabled={enCours}
            aria-label={`Valider : ${resume}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#2ee6a6]/60 bg-[#2ee6a6]/15 px-3 text-sm font-medium text-texte hover:bg-[#2ee6a6]/25 disabled:opacity-50"
          >
            <Check size={16} aria-hidden="true" />
            {validation ? "Validation…" : "Valider"}
          </button>
        </form>
        <button
          type="button"
          disabled={enCours}
          aria-expanded={surPlace ? saisie : undefined}
          onClick={() => {
            setMotif("");
            if (surPlace) setSaisie(true);
            else dialogue.current?.showModal();
          }}
          aria-label={`Refuser : ${resume}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#ff4d6d]/60 bg-[#ff4d6d]/10 px-3 text-sm font-medium text-texte hover:bg-[#ff4d6d]/20 disabled:opacity-50"
        >
          <X size={16} aria-hidden="true" />
          Refuser
        </button>
      </div>
      {erreur && (
        <p role="alert" className="flex max-w-sm items-start gap-1.5 text-sm text-erreur">
          <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          {erreur}
        </p>
      )}

      {surPlace ? (
        saisie && <div className="rounded-xl border border-bord bg-surface-2/60 p-4">{formulaire}</div>
      ) : (
        <dialog
          ref={dialogue}
          aria-labelledby={`${idMotif}-titre`}
          onClick={(e) => {
            if (e.target === e.currentTarget) dialogue.current?.close();
          }}
          className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-bord bg-surface/90 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop-blur-xl backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
        >
          <div className="p-6">{formulaire}</div>
        </dialog>
      )}
    </div>
  );
}
