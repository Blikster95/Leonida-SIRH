"use client";

import { useId } from "react";
import { EyeOff } from "lucide-react";
import { NOTES, TEXTE_MAX } from "../donnees/types";
import { CARTE } from "./commun";

/** Briques des 5 sections du formulaire d'entretien. */

export const ZONE = "w-full rounded-lg border border-bord-champ bg-fond px-3 py-2 text-sm text-texte";

export function Section({ numero, titre, aide, children }: { numero: number; titre: string; aide?: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`${CARTE} p-5`}>
      <div className="mb-4 flex items-start gap-3">
        <span aria-hidden="true" className="degrade-action grid size-8 shrink-0 place-items-center rounded-lg text-sm font-semibold text-white">
          {numero}
        </span>
        <div>
          <h2 id={id} className="font-titre text-xl font-semibold">{titre}</h2>
          {aide && <p className="text-sm text-texte-2">{aide}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** Contenu de l'évaluateur, non communiqué au collaborateur avant la soumission. */
export function Masque() {
  return (
    <p className="flex items-center gap-2 rounded-xl border border-dashed border-bord-champ px-4 py-3 text-sm text-texte-2">
      <EyeOff size={16} aria-hidden="true" className="shrink-0" />
      Visible dès que votre évaluateur vous aura soumis l&apos;entretien.
    </p>
  );
}

/** Texte libre : zone de saisie si `editable`, sinon lecture seule avec les retours à la ligne. */
export function TexteLibre({
  libelle,
  valeur,
  editable,
  masque = false,
  onChange,
}: {
  libelle: string;
  valeur: string;
  editable: boolean;
  masque?: boolean;
  onChange: (v: string) => void;
}) {
  const id = useId();
  if (!editable)
    return (
      <div>
        <p className="mb-1.5 text-sm font-medium">{libelle}</p>
        {masque ? (
          <Masque />
        ) : (
          <p className={`rounded-lg bg-surface-2/50 px-3 py-2 text-sm break-words whitespace-pre-wrap ${valeur ? "" : "text-texte-2"}`}>
            {valeur || "Non renseigné"}
          </p>
        )}
      </div>
    );
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{libelle}</label>
      <textarea id={id} rows={5} maxLength={TEXTE_MAX} value={valeur} onChange={(e) => onChange(e.target.value)} className={ZONE} />
    </div>
  );
}

/** Échelle de 1 à 5 : boutons radio, avec le libellé de la note choisie (ou de toutes si `complete`). */
export function Echelle({
  legende,
  valeur,
  libelles,
  editable,
  complete = false,
  onChange,
}: {
  legende: string;
  valeur: number | null;
  libelles: Record<string, string>;
  editable: boolean;
  complete?: boolean;
  onChange: (n: number | null) => void;
}) {
  const nom = useId();
  if (!editable)
    return (
      <p className="text-sm">
        {valeur === null ? (
          <span className="text-texte-2">Non évalué</span>
        ) : (
          <>
            <span className="font-titre text-xl font-semibold tabular-nums">{valeur}</span>
            <span className="text-texte-2"> / 5 · </span>
            <span className="font-medium">{libelles[valeur]}</span>
          </>
        )}
      </p>
    );
  return (
    <fieldset>
      <legend className="sr-only">{legende}</legend>
      <div className={complete ? "grid gap-2 sm:grid-cols-5" : "flex flex-wrap items-center gap-1.5"}>
        {NOTES.map((n) => (
          <label
            key={n}
            title={libelles[n]}
            className={`relative flex cursor-pointer items-center justify-center gap-2 rounded-lg border text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
              complete ? "min-h-12 px-3 py-2" : "size-9"
            } ${valeur === n ? "degrade-action border-transparent text-white" : "border-bord-champ bg-fond hover:bg-surface-2"}`}
          >
            <input type="radio" name={nom} value={n} checked={valeur === n} onChange={() => onChange(n)} className="absolute inset-0 cursor-pointer opacity-0" />
            {n}
            <span className={complete ? "text-xs font-normal" : "sr-only"}>{libelles[n]}</span>
          </label>
        ))}
        {!complete && valeur !== null && (
          <>
            <span className="ml-1 text-sm text-texte-2">{libelles[valeur]}</span>
            <button type="button" onClick={() => onChange(null)} aria-label={`Effacer la note : ${legende}`} className="rounded px-1.5 text-xs text-texte-2 underline hover:text-texte">
              Effacer
            </button>
          </>
        )}
      </div>
    </fieldset>
  );
}
