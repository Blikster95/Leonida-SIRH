"use client";

import { useRef, useState, useTransition } from "react";
import { Calculator, Lock } from "lucide-react";
import { previsualiserPeriode, validerPeriode } from "../donnees/actions";
import { libelleMois, type EtatAction, type LigneRecapitulatif, type PeriodePaie, type Previsualisation } from "../donnees/types";
import { BOUTON, BOUTON_PRINCIPAL, MentionPedagogique, Retour } from "./commun";
import { Recapitulatif } from "./Recapitulatif";

/**
 * Calcul des bulletins du mois. Période en cours : prévisualisation (rien n'est écrit) et validation définitive, après
 * confirmation. Période validée : bulletins enregistrés. `modifications` : variables saisies mais pas encore enregistrées.
 */
export function CalculPeriode({ periode, enregistres, modifications }: { periode: PeriodePaie; enregistres: LigneRecapitulatif[] | null; modifications: boolean }) {
  const [apercu, setApercu] = useState<Previsualisation | null>(null);
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, demarrer] = useTransition();
  const modale = useRef<HTMLDialogElement>(null);
  const mois = libelleMois(periode);
  const verrouille = periode.statut === "VALIDEE";

  const previsualiser = () =>
    demarrer(async () => {
      setEtat(null);
      setApercu(await previsualiserPeriode(periode.id));
    });
  const valider = () =>
    demarrer(async () => {
      const r = await validerPeriode(periode.id);
      modale.current?.close();
      setEtat(r);
      if (r?.ok) setApercu(null);
    });
  const lignes = verrouille ? enregistres : apercu?.ok && !modifications ? apercu.lignes : null;

  return (
    <section aria-labelledby="titre-calcul" data-tour="paie-calcul" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="titre-calcul" className="font-titre text-xl font-semibold">
            Bulletins de {mois}
          </h2>
          <p className="text-sm text-texte-2">
            {verrouille
              ? "Période validée : bulletins définitifs, visibles par chaque salarié dans « Mes bulletins »."
              : modifications
                ? "Enregistrez d'abord vos modifications : le calcul part des variables enregistrées."
                : "La prévisualisation n'enregistre rien. La validation est définitive."}
          </p>
        </div>
        {!verrouille && (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={enCours || modifications} onClick={previsualiser} className={BOUTON}>
              <Calculator size={16} aria-hidden="true" />
              {enCours ? "Calcul…" : "Prévisualiser les bulletins"}
            </button>
            <button type="button" disabled={enCours || modifications} onClick={() => modale.current?.showModal()} className={BOUTON_PRINCIPAL}>
              <Lock size={16} aria-hidden="true" />
              Calculer et valider la période
            </button>
          </div>
        )}
      </div>

      <Retour etat={etat} />
      {apercu && !apercu.ok && <Retour etat={apercu} />}
      {!verrouille && apercu?.ok && apercu.sansSalaire.length > 0 && (
        <Retour etat={{ ok: false, erreur: `Salaire manquant dans le contrat, validation impossible : ${apercu.sansSalaire.join(", ")}.` }} />
      )}
      {lignes && (
        <>
          <MentionPedagogique />
          <Recapitulatif lignes={lignes} titre={`${verrouille ? "Bulletins" : "Prévisualisation des bulletins"}, ${mois}`} />
        </>
      )}

      <dialog
        ref={modale}
        aria-labelledby="titre-validation"
        onCancel={(e) => {
          if (enCours) e.preventDefault();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-bord bg-surface p-6 text-sm leading-6 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
      >
        <h3 id="titre-validation" className="mb-3 font-titre text-xl font-semibold">
          Valider la paie de {mois} ?
        </h3>
        <p className="font-medium text-erreur">Cette action est irréversible.</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Les bulletins sont calculés et enregistrés pour tous les salariés à payer.</li>
          <li>Les variables et les réglages du mois sont figés : plus aucune correction possible.</li>
          <li>Chaque salarié peut aussitôt consulter et télécharger son bulletin.</li>
        </ul>
        <div className="mt-4">
          <MentionPedagogique />
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" autoFocus disabled={enCours} onClick={() => modale.current?.close()} className={BOUTON}>
            Annuler
          </button>
          <button type="button" disabled={enCours} onClick={valider} className={BOUTON_PRINCIPAL}>
            <Lock size={16} aria-hidden="true" />
            {enCours ? "Validation…" : "Valider définitivement"}
          </button>
        </div>
      </dialog>
    </section>
  );
}
