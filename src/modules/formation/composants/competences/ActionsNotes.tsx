"use client";

import { Check, Megaphone, Send, Undo2, X } from "lucide-react";
import { completerNote, deciderNote, enregistrerAutoEvaluation, solliciterExperts } from "../../donnees/actionsCompetences";
import { ErreurChamp, FormAction } from "../FormAction";
import { BOUTON, BOUTON_DANGER, BOUTON_PRINCIPAL, CHAMP, LIBELLE, ZONE } from "../styles";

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

/** Auto-évaluation du salarié (À VALIDER) : compétence, niveau 1-10, commentaire ; jamais note officielle. */
export function AutoEvaluation({ competences, echelle }: { competences: string[]; echelle: string }) {
  return (
    <FormAction action={enregistrerAutoEvaluation} className="grid gap-3 sm:grid-cols-3">
      {(enCours, e) => (
        <>
          <label className="block">
            <span className={LIBELLE}>
              Compétence
              <ErreurChamp id="err-auto-comp" message={e.competenceAuto} />
            </span>
            <select name="competence" className={CHAMP}>
              <option value="">—</option>
              {competences.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={LIBELLE}>
              Mon niveau (1 à 10)
              <ErreurChamp id="err-auto-note" message={e.note} />
            </span>
            <input name="note" type="number" min={1} max={10} className={`${CHAMP} tabular-nums`} aria-describedby="aide-auto-echelle" />
            <span id="aide-auto-echelle" className="mt-1 block text-xs text-texte-2">
              {echelle}
            </span>
          </label>
          <label className="block">
            <span className={LIBELLE}>Commentaire</span>
            <textarea name="commentaire" rows={2} maxLength={1000} className={ZONE} />
          </label>
          <div className="sm:col-span-3">
            <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
              <Send size={16} aria-hidden="true" />
              Enregistrer mon auto-évaluation
            </button>
          </div>
        </>
      )}
    </FormAction>
  );
}

/** Sollicitation des experts d'une compétence depuis une alerte d'analyse (F3-44). */
export function SolliciterExperts({ competence, experts }: { competence: string; experts: number }) {
  return (
    <FormAction action={solliciterExperts} className="flex flex-wrap items-center gap-1" confirmer={`Solliciter ${experts} expert(s) en ${competence} ?`}>
      {(enCours) => (
        <>
          <input type="hidden" name="competence" value={competence} />
          <label>
            <span className="sr-only">Message aux experts en {competence}</span>
            <input name="message" maxLength={500} placeholder="Message (facultatif)" className={`${CHAMP} min-h-8 w-40 text-xs`} />
          </label>
          <button type="submit" disabled={enCours} className="inline-flex min-h-8 items-center gap-1 underline-offset-2 hover:underline">
            <Megaphone size={14} aria-hidden="true" />
            Solliciter l’expert
            <span className="sr-only"> en {competence}</span>
          </button>
        </>
      )}
    </FormAction>
  );
}
