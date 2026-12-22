"use client";

import { useId, useState } from "react";
import { BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, CARTE } from "./commun";

/** Bouton d'une action définitive : un premier clic affiche la question, un second confirme. */
export function BoutonConfirme({
  icone,
  libelle,
  question,
  confirmer,
  enCours,
  disabled = false,
  secondaire = false,
  onConfirmer,
}: {
  icone: React.ReactNode;
  libelle: string;
  question: string;
  confirmer: string;
  enCours: boolean;
  disabled?: boolean;
  secondaire?: boolean;
  onConfirmer: () => void;
}) {
  const id = useId();
  const [ouvert, setOuvert] = useState(false);
  if (!ouvert || disabled)
    return (
      <button
        type="button"
        disabled={disabled || enCours}
        onClick={() => setOuvert(true)}
        className={secondaire ? `${BOUTON_SECONDAIRE} border border-bord-champ disabled:opacity-50` : BOUTON_PRINCIPAL}
      >
        {icone}
        {libelle}
      </button>
    );
  return (
    <div
      role="alertdialog"
      aria-labelledby={id}
      onKeyDown={(e) => e.key === "Escape" && setOuvert(false)}
      className={`${CARTE} flex max-w-xl flex-wrap items-center justify-end gap-2 p-4`}
    >
      <p id={id} className="w-full text-sm">{question}</p>
      <button type="button" autoFocus disabled={enCours} onClick={() => setOuvert(false)} className={BOUTON_SECONDAIRE}>
        Annuler
      </button>
      <button
        type="button"
        disabled={enCours}
        onClick={() => {
          setOuvert(false);
          onConfirmer();
        }}
        className={BOUTON_PRINCIPAL}
      >
        {confirmer}
      </button>
    </div>
  );
}
