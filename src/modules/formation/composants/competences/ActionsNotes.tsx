"use client";

import { Check, Undo2, X } from "lucide-react";
import { completerNote, deciderNote } from "../../donnees/actionsCompetences";
import { ErreurChamp, FormAction } from "../FormAction";
import { BOUTON, BOUTON_DANGER, BOUTON_PRINCIPAL, CHAMP, LIBELLE } from "../styles";

/** Décision RH sur une proposition de note (commentaire obligatoire pour refuser ou demander un complément). */
export function DecisionNote({ id }: { id: number }) {
  return (
    <FormAction action={deciderNote} className="flex flex-wrap items-end gap-2">
      {(enCours, e) => (
        <>
          <input type="hidden" name="demande" value={id} />
          <label className="block">
            <span className="sr-only">Commentaire</span>
            <input name="commentaire" placeholder="Commentaire (obligatoire si refus)" maxLength={1000} className={`${CHAMP} w-56`} aria-invalid={!!e.commentaire} />
            <ErreurChamp id={`err-dn-${id}`} message={e.commentaire} />
          </label>
          <button type="submit" name="decision" value="VALIDER" disabled={enCours} className={BOUTON_PRINCIPAL}>
            <Check size={16} aria-hidden="true" />
            Valider
          </button>
          <button type="submit" name="decision" value="COMPLEMENT" disabled={enCours} className={BOUTON}>
            <Undo2 size={16} aria-hidden="true" />
            Compléter
          </button>
          <button type="submit" name="decision" value="REFUSER" disabled={enCours} className={BOUTON_DANGER}>
            <X size={16} aria-hidden="true" />
            Refuser
          </button>
        </>
      )}
    </FormAction>
  );
}

/** L'auteur complète (nouvelle note, motif) ou annule sa proposition. */
export function CompleterNote({ id, aCompleter }: { id: number; aCompleter: boolean }) {
  return (
    <FormAction action={completerNote} className="flex flex-wrap items-end gap-2">
      {(enCours, e) => (
        <>
          <input type="hidden" name="demande" value={id} />
          {aCompleter && (
            <>
              <label className="block">
                <span className={LIBELLE}>
                  Note
                  <ErreurChamp id={`err-cn-${id}`} message={e.note} />
                </span>
                <input name="note" type="number" min={1} max={10} className={`${CHAMP} w-20`} />
              </label>
              <label className="block">
                <span className={LIBELLE}>
                  Motif
                  <ErreurChamp id={`err-cm-${id}`} message={e.motif} />
                </span>
                <input name="motif" maxLength={500} className={`${CHAMP} w-56`} />
              </label>
              <button type="submit" name="envoi" value="completer" disabled={enCours} className={BOUTON_PRINCIPAL}>
                Renvoyer
              </button>
            </>
          )}
          <button type="submit" name="envoi" value="annuler" disabled={enCours} className={BOUTON_DANGER}>
            Annuler
          </button>
        </>
      )}
    </FormAction>
  );
}
