"use client";

import { useActionState, useCallback, useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, PiggyBank, X } from "lucide-react";
import { transfererVersCet } from "../donnees/actionsCet";
import type { TransfertCet as EtatTransfert } from "../donnees/reglesCet";
import { formaterNombre, type EtatAction } from "../donnees/types";

/**
 * Bouton « Transférer vers mon CET » de la carte CET (Espace Utilisateur) et sa modale de confirmation
 * (<dialog> natif : piège de focus et touche Échap inclus). Le calcul vient du serveur (`calculerTransfertCet`) ;
 * `transfererVersCet` le refait sous verrous et refuse si le total a changé entre-temps.
 *   - MASQUE : rien n'est affiché ;
 *   - DESACTIVE : bouton grisé, raison affichée juste dessous (`aria-describedby`) ;
 *   - ACTIF : le bouton ouvre la modale (récapitulatif, avant → après, Confirmer / Annuler).
 * `soldes` : solde actuel des compteurs sources (CP et RTT / JDR), pour l'aperçu avant → après.
 */
export function TransfertCet({ transfert, soldes }: { transfert: EtatTransfert; soldes: { cp: number; repos: number } }) {
  const ref = useRef<HTMLDialogElement>(null);
  const idRaison = useId();
  // Calcul figé à l'ouverture (`n` change à chaque fois : la confirmation repart sans l'erreur d'un essai précédent).
  // Après le transfert, la page est rechargée avec un nouveau calcul (souvent grisé) : la modale ne doit pas
  // disparaître avant d'avoir relayé le succès.
  const [ouverture, setOuverture] = useState<{ n: number; t: Actif; soldes: { cp: number; repos: number } } | null>(null);
  const [succes, setSucces] = useState<string | null>(null);
  const fermer = useCallback(() => ref.current?.close(), []);
  const reussi = useCallback(
    (message: string) => {
      setSucces(message);
      fermer();
    },
    [fermer],
  );

  if (transfert.etat === "MASQUE") return null;
  const actif = transfert.etat === "ACTIF";

  return (
    <div className="mt-3 border-t border-bord pt-3">
      <button
        type="button"
        disabled={!actif}
        aria-describedby={actif ? undefined : idRaison}
        onClick={() => {
          if (transfert.etat !== "ACTIF") return;
          setSucces(null);
          setOuverture((o) => ({ n: (o?.n ?? 0) + 1, t: transfert, soldes }));
          ref.current?.showModal();
        }}
        className="degrade-action inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50 disabled:[background-image:none] disabled:bg-surface-2 disabled:text-texte-2"
      >
        <PiggyBank size={16} aria-hidden="true" />
        Transférer vers mon CET
      </button>
      {transfert.etat === "DESACTIVE" && (
        <p id={idRaison} className="mt-2 text-xs text-texte-2">
          {transfert.raison}.
        </p>
      )}
      {succes && (
        <p role="status" className="mt-2 flex items-start gap-1.5 text-xs text-texte">
          <CheckCircle2 size={14} aria-hidden="true" className="mt-px shrink-0 text-accent" />
          {succes} Le détail vous a été envoyé dans « Mes échanges ».
        </p>
      )}
      <dialog
        ref={ref}
        aria-labelledby="titre-transfert-cet"
        onClick={(e) => {
          if (e.target === e.currentTarget) fermer();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-bord bg-surface/90 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop-blur-xl backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
      >
        {ouverture && <Confirmation key={ouverture.n} t={ouverture.t} soldes={ouverture.soldes} fermer={fermer} reussi={reussi} />}
      </dialog>
    </div>
  );
}

type Actif = Extract<EtatTransfert, { etat: "ACTIF" }>;
const j = (n: number) => `${formaterNombre(n)} j`;

function Confirmation({
  t,
  soldes,
  fermer,
  reussi,
}: {
  t: Actif;
  soldes: { cp: number; repos: number };
  fermer: () => void;
  reussi: (message: string) => void;
}) {
  const [etat, soumettre, enCours] = useActionState<EtatAction, FormData>(transfererVersCet, null);
  useEffect(() => {
    if (etat?.ok) reussi(etat.message);
  }, [etat, reussi]);

  const repos = t.rtt + t.jdr;
  const libelleRepos = t.rtt > 0 && t.jdr > 0 ? "RTT / JDR" : t.jdr > 0 ? "JDR" : "RTT";
  const parts = [
    t.rtt > 0 ? `${j(t.rtt)} RTT` : null,
    t.jdr > 0 ? `${j(t.jdr)} JDR` : null,
    t.cp > 0 ? `${j(t.cp)} CP (5e semaine)` : null,
  ].filter((p): p is string => p !== null);
  const lignes = [
    { libelle: "Compte épargne-temps (CET)", avant: t.cetAvant, apres: t.cetApres, credit: true },
    ...(repos > 0 ? [{ libelle: libelleRepos, avant: soldes.repos, apres: Math.max(0, soldes.repos - repos), credit: false }] : []),
    ...(t.cp > 0 ? [{ libelle: "Congés payés", avant: soldes.cp, apres: Math.max(0, soldes.cp - t.cp), credit: false }] : []),
  ];

  return (
    <form action={soumettre} className="p-6">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 id="titre-transfert-cet" className="font-titre text-xl font-semibold">
            Transférer vers mon CET
          </h2>
          <p className="text-sm text-texte-2">Vérifiez le calcul avant de confirmer : 1 j transféré = 1 j crédité.</p>
        </div>
        <button
          type="button"
          onClick={fermer}
          aria-label="Fermer"
          className="grid size-9 shrink-0 place-items-center rounded-xl text-texte-2 hover:bg-surface-2 hover:text-texte"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <input type="hidden" name="total" value={t.total} />
      <p className="rounded-xl border border-bord bg-surface-2/60 p-4 text-sm">
        {parts.join(" + ")} = <span className="font-semibold">+{j(t.total)}</span> vers votre CET
      </p>

      <table className="mt-4 w-full text-sm">
        <caption className="sr-only">Compteurs avant et après le transfert</caption>
        <thead className="text-xs text-texte-2">
          <tr>
            <th scope="col" className="pb-2 text-left font-normal">
              Compteur
            </th>
            <th scope="col" className="pb-2 text-right font-normal">
              Avant
            </th>
            <th scope="col" className="pb-2 text-right font-normal">
              <span className="sr-only">vers</span>
            </th>
            <th scope="col" className="pb-2 text-right font-normal">
              Après
            </th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {lignes.map((l) => (
            <tr key={l.libelle} className="border-t border-bord">
              <th scope="row" className="py-2 text-left font-medium">
                {l.libelle}
              </th>
              <td className="py-2 text-right text-texte-2">{j(l.avant)}</td>
              <td className="w-8 py-2 text-center text-texte-2">
                <ArrowRight size={14} aria-hidden="true" className="inline" />
              </td>
              <td className={`py-2 text-right font-semibold ${l.credit ? "text-accent" : ""}`}>{j(l.apres)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {etat && !etat.ok && (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-4 text-sm">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" />
          {etat.erreur}
        </p>
      )}

      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" onClick={fermer} className="h-10 rounded-xl px-4 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte">
          Annuler
        </button>
        <button
          type="submit"
          disabled={enCours}
          className="degrade-action h-10 rounded-xl px-5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enCours ? "Transfert…" : "Confirmer le transfert"}
        </button>
      </div>
    </form>
  );
}
