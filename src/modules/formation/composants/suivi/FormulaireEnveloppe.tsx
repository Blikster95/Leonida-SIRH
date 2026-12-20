"use client";

import { enregistrerEnveloppe } from "../../donnees/actionsSuivi";
import { FormAction } from "../FormAction";
import { BOUTON, CHAMP } from "../styles";

/** Modification de l'enveloppe annuelle d'une équipe (Responsable RH, chargé SIRH). */
export function FormulaireEnveloppe({ service, libelle, annee, montant }: { service: string; libelle: string; annee: number; montant: number }) {
  return (
    <FormAction action={enregistrerEnveloppe} className="flex flex-wrap items-center gap-2">
      {(enCours) => (
        <>
          <input type="hidden" name="service" value={service} />
          <input type="hidden" name="annee" value={annee} />
          <input name="montant" inputMode="decimal" defaultValue={montant} aria-label={`Enveloppe ${libelle} ${annee} en euros`} className={`${CHAMP} w-28`} />
          <button type="submit" disabled={enCours} className={BOUTON}>
            OK
          </button>
        </>
      )}
    </FormAction>
  );
}
