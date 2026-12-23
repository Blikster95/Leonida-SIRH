"use client";

import { useActionState, useId, useState } from "react";
import { Banknote, Info, Plus, Save, Trash2 } from "lucide-react";
import { enregistrerParametresPaie } from "../donnees/actionsPaie";
import type { EtatAction } from "../donnees/types";
import { GROUPES_PAIE, MAX_PALIERS, MENTION_PEDAGOGIQUE, type ChampPaie, type PalierAnciennete, type ParametresPaie, type ValeurPaie } from "../donnees/typesPaie";
import { CarteVerre } from "./CarteVerre";
import { surSoumission } from "./soumission";
import { BOUTON_ICONE, BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, CHAMP, Retour, TitreBloc } from "./commun";

/** Réglages de la paie : tous les champs de `paie_parametres`, dans un seul formulaire. */
export function ReglagesPaie({ parametres: p }: { parametres: ParametresPaie }) {
  const id = useId();
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(enregistrerParametresPaie, null);
  const enFaute = etat && !etat.ok ? etat.champ : undefined;
  return (
    <section aria-labelledby={id}>
      <TitreBloc
        id={id}
        icone={<Banknote size={20} aria-hidden="true" />}
        titre="Paie"
        sousTitre="Taux, montants et paliers utilisés par le module Paie."
      />
      <p role="note" className="mb-4 flex items-start gap-2 rounded-xl border border-alerte/40 bg-alerte/10 px-3 py-2 text-sm">
        <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-alerte" />
        {MENTION_PEDAGOGIQUE}
      </p>
      <form onSubmit={surSoumission(envoyer)} className="space-y-4">
        <div data-tour="param-paie-reglages" className="scroll-mt-20 grid gap-4 lg:grid-cols-2">
          {GROUPES_PAIE.map((g) => (
            <CarteVerre key={g.cle} className={`p-5 ${g.cle === "dsn" ? "lg:col-span-2" : ""}`}>
              <fieldset>
                <legend className="font-titre text-base font-semibold">{g.titre}</legend>
                {g.aide && <p className="mt-1 text-xs text-texte-2">{g.aide}</p>}
                <div className={`mt-3 grid gap-3 sm:grid-cols-2 ${g.cle === "dsn" ? "lg:grid-cols-4" : ""}`}>
                  {g.champs.map((c) => (
                    <Champ key={c.colonne} champ={c} valeur={p.valeurs[c.colonne]} enFaute={enFaute === c.colonne} />
                  ))}
                </div>
              </fieldset>
            </CarteVerre>
          ))}
          <Paliers initiaux={p.paliers} enFaute={enFaute === "paliers"} />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-4">
          <Retour etat={etat} />
          <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
            <Save size={16} aria-hidden="true" />
            {enCours ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </form>
    </section>
  );
}

function Champ({ champ: c, valeur, enFaute }: { champ: ChampPaie; valeur: ValeurPaie; enFaute: boolean }) {
  const id = useId();
  const large = c.type === "texte" && c.max > 200;
  return (
    <div className={large ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {c.libelle}
        {c.type === "texte" && c.facultatif && <span className="font-normal text-texte-2"> (facultatif)</span>}
      </label>
      <div className="flex items-center gap-2">
        {c.type === "nombre" ? (
          <input
            id={id}
            name={c.colonne}
            type="number"
            required
            min={c.min}
            max={c.max}
            step={c.entier ? 1 : 0.01}
            defaultValue={valeur ?? ""}
            aria-describedby={`${id}-unite`}
            aria-invalid={enFaute || undefined}
            className={`${CHAMP} tabular-nums`}
          />
        ) : (
          <input
            id={id}
            name={c.colonne}
            type={c.saisie ?? "text"}
            required={!c.facultatif}
            maxLength={c.max}
            defaultValue={valeur ?? ""}
            aria-invalid={enFaute || undefined}
            className={CHAMP}
          />
        )}
        {c.type === "nombre" && (
          <span id={`${id}-unite`} className="shrink-0 text-sm text-texte-2">
            {c.unite}
          </span>
        )}
      </div>
    </div>
  );
}

/** Paliers de la prime d'ancienneté : lignes à ajouter, modifier ou retirer. */
function Paliers({ initiaux, enFaute }: { initiaux: PalierAnciennete[]; enFaute: boolean }) {
  const [lignes, setLignes] = useState(() => initiaux.map((p, i) => ({ cle: i, annees: String(p.annees), taux: String(p.taux) })));
  const changer = (cle: number, v: Partial<{ annees: string; taux: string }>) => setLignes((l) => l.map((x) => (x.cle === cle ? { ...x, ...v } : x)));
  return (
    <CarteVerre data-tour="param-paie-anciennete" className={`scroll-mt-20 p-5 lg:col-span-2 ${enFaute ? "border-erreur" : ""}`}>
      <fieldset>
        <legend className="font-titre text-base font-semibold">Prime d&apos;ancienneté (IDCC 1513)</legend>
        <p className="mt-1 text-xs text-texte-2">
          En % du salaire de base, à partir du nombre d&apos;années révolues. Seul le palier le plus élevé atteint s&apos;applique.
        </p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {lignes.map((l, i) => (
            <li key={l.cle} className="flex items-center gap-2 text-sm">
              <input
                name="palierAnnees"
                type="number"
                required
                min={1}
                max={60}
                step={1}
                value={l.annees}
                onChange={(e) => changer(l.cle, { annees: e.target.value })}
                aria-label={`Palier ${i + 1} : années révolues`}
                className={`${CHAMP} tabular-nums`}
              />
              <span className="shrink-0 text-texte-2">ans =</span>
              <input
                name="palierTaux"
                type="number"
                required
                min={0}
                max={100}
                step={0.01}
                value={l.taux}
                onChange={(e) => changer(l.cle, { taux: e.target.value })}
                aria-label={`Palier ${i + 1} : taux en %`}
                className={`${CHAMP} tabular-nums`}
              />
              <span className="shrink-0 text-texte-2">%</span>
              <button
                type="button"
                onClick={() => setLignes((x) => x.filter((y) => y.cle !== l.cle))}
                aria-label={`Retirer le palier ${i + 1}`}
                title="Retirer ce palier"
                className={BOUTON_ICONE}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        {lignes.length === 0 && <p className="mt-3 text-sm text-texte-2">Aucun palier : aucune prime d&apos;ancienneté ne sera calculée.</p>}
        <button
          type="button"
          disabled={lignes.length >= MAX_PALIERS}
          onClick={() => setLignes((l) => [...l, { cle: Math.max(-1, ...l.map((x) => x.cle)) + 1, annees: "", taux: "" }])}
          className={`${BOUTON_SECONDAIRE} mt-3 disabled:opacity-50`}
        >
          <Plus size={16} aria-hidden="true" />
          Ajouter un palier
        </button>
      </fieldset>
    </CarteVerre>
  );
}
