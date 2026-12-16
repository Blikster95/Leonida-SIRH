"use client";

import { Send, Star, X } from "lucide-react";
import { annulerDemande, basculerSouhait, demanderInscription } from "../donnees/actionsSalarie";
import { ErreurChamp, FormAction } from "./FormAction";
import { BOUTON, BOUTON_PRINCIPAL, ZONE } from "./styles";

/** F1-07 : « Demander à m'inscrire » (sur une session, ou sans session : besoin transmis au Lot 2). */
export function DemandeInscription({ idFormation, idSession, libelle }: { idFormation: number; idSession: number | null; libelle: string }) {
  const id = `com-${idFormation}-${idSession ?? 0}`;
  return (
    <FormAction action={demanderInscription} className="w-full">
      {(enCours, erreurs) => (
        <div className="space-y-2">
          <input type="hidden" name="formation" value={idFormation} />
          {idSession && <input type="hidden" name="session" value={idSession} />}
          <details>
            <summary className="cursor-pointer text-xs text-texte-2">Ajouter un commentaire (facultatif)</summary>
            <label htmlFor={id} className="sr-only">
              Commentaire pour votre manager
            </label>
            <textarea id={id} name="commentaire" maxLength={1000} rows={2} className={`${ZONE} mt-1`} placeholder="Contexte, objectif, contrainte de dates…" />
            <ErreurChamp id={`${id}-e`} message={erreurs.commentaire} />
          </details>
          <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
            <Send size={16} aria-hidden="true" />
            {enCours ? "Envoi…" : libelle}
          </button>
        </div>
      )}
    </FormAction>
  );
}

export function Souhait({ idFormation, actif }: { idFormation: number; actif: boolean }) {
  return (
    <FormAction action={basculerSouhait}>
      {(enCours) => (
        <>
          <input type="hidden" name="formation" value={idFormation} />
          <button type="submit" disabled={enCours} aria-pressed={actif} className={BOUTON}>
            <Star size={16} aria-hidden="true" className={actif ? "fill-current text-alerte" : ""} />
            {actif ? "Dans mes souhaits" : "Ajouter à mes souhaits"}
          </button>
        </>
      )}
    </FormAction>
  );
}

export function AnnulerDemande({ id }: { id: number }) {
  return (
    <FormAction action={annulerDemande} confirmer="Annuler cette demande d’inscription ?">
      {(enCours) => (
        <>
          <input type="hidden" name="demande" value={id} />
          <button type="submit" disabled={enCours} className={BOUTON}>
            <X size={16} aria-hidden="true" />
            Annuler la demande
          </button>
        </>
      )}
    </FormAction>
  );
}
