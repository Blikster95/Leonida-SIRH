"use client";

import { Ban, Check, Undo2, X } from "lucide-react";
import { annulerBesoin, deciderBesoin } from "../../donnees/actionsBesoins";
import { ErreurChamp, FormAction } from "../FormAction";
import { BOUTON, BOUTON_DANGER, BOUTON_PRINCIPAL, CHAMP, LIBELLE, ZONE } from "../styles";

/**
 * Décision du valideur (manager ou RH) : commentaire obligatoire pour refuser ou demander un complément.
 * Le composant reste monté après la décision (`actif` = false) pour garder le message de retour et les alertes budget.
 */
export function DecisionBesoin({ id, etapeRh, coutEstime, actif }: { id: number; etapeRh: boolean; coutEstime: number | null; actif: boolean }) {
  return (
    <FormAction action={deciderBesoin} className="space-y-3">
      {(enCours, e) =>
        !actif ? null : (
          <>
            <input type="hidden" name="besoin" value={id} />
            {etapeRh && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className={LIBELLE}>
                    Coût par participant (€) <span aria-hidden="true">*</span>
                    <ErreurChamp id="err-cout-dec" message={e.cout} />
                  </span>
                  <input name="cout" inputMode="decimal" defaultValue={coutEstime ?? ""} className={CHAMP} aria-invalid={!!e.cout} />
                </label>
                <label className="flex min-h-10 items-center gap-2 self-end text-sm">
                  <input type="checkbox" name="hors" value="1" className="size-4" />
                  Hors enveloppe (urgence financée autrement, sans impact sur l’année suivante)
                </label>
                <fieldset className="rounded-xl border border-bord p-3 sm:col-span-2" aria-describedby="aide-derogation">
                  <legend className="px-1 text-sm font-medium">Dérogation budgétaire RH (si l’enveloppe dépasse 100 %)</legend>
                  <p id="aide-derogation" className="mb-2 text-xs text-texte-2">
                    Requise uniquement en cas de dépassement ; la dérogation et son motif sont tracés.
                  </p>
                  <label className="flex min-h-10 items-center gap-2 text-sm">
                    <input type="checkbox" name="derogation" value="1" className="size-4" aria-invalid={!!e.derogation} />
                    J’accorde une dérogation au dépassement d’enveloppe
                  </label>
                  <label className="block">
                    <span className={LIBELLE}>
                      Motif de la dérogation
                      <ErreurChamp id="err-derog" message={e.derogation} />
                    </span>
                    <input name="motifDerogation" maxLength={500} className={CHAMP} aria-invalid={!!e.derogation} />
                  </label>
                </fieldset>
              </div>
            )}
            <label className="block">
              <span className={LIBELLE}>
                Commentaire (obligatoire pour refuser ou demander un complément)
                <ErreurChamp id="err-com" message={e.commentaire} />
              </span>
              <textarea name="commentaire" rows={2} maxLength={2000} className={ZONE} aria-invalid={!!e.commentaire} />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" name="decision" value="VALIDER" disabled={enCours} className={BOUTON_PRINCIPAL}>
                <Check size={16} aria-hidden="true" />
                {etapeRh ? "Valider (RH) et planifier" : "Valider"}
              </button>
              <button type="submit" name="decision" value="COMPLEMENT" disabled={enCours} className={BOUTON}>
                <Undo2 size={16} aria-hidden="true" />
                Demander un complément
              </button>
              <button type="submit" name="decision" value="REFUSER" disabled={enCours} className={BOUTON_DANGER}>
                <X size={16} aria-hidden="true" />
                Refuser
              </button>
            </div>
          </>
        )
      }
    </FormAction>
  );
}

export function AnnulerBesoin({ id }: { id: number }) {
  return (
    <FormAction action={annulerBesoin} confirmer="Annuler ce besoin de formation ?">
      {(enCours) => (
        <>
          <input type="hidden" name="besoin" value={id} />
          <button type="submit" disabled={enCours} className={BOUTON_DANGER}>
            <Ban size={16} aria-hidden="true" />
            Annuler le besoin
          </button>
        </>
      )}
    </FormAction>
  );
}
