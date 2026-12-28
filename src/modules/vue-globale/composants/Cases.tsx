import type { Option } from "../donnees/selectionRecapitulatif";

const LIEN = "text-sm text-accent hover:underline disabled:cursor-not-allowed disabled:text-texte-2 disabled:no-underline disabled:opacity-60";

/** Groupe de cases à cocher, avec « Tout sélectionner » et « Tout désélectionner ». `coches` peut contenir des valeurs d'autres groupes, ignorées. */
export function Cases({ titre, options, coches, changer }: { titre: string; options: (Option & { detail?: string })[]; coches: string[]; changer: (v: string[]) => void }) {
  const toutes = options.map((o) => o.valeur);
  return (
    <fieldset>
      <legend className="sr-only">{titre}</legend>
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <p aria-hidden="true" className="text-sm font-medium">{titre}</p>
        <button type="button" className={LIEN} disabled={toutes.every((v) => coches.includes(v))} onClick={() => changer(toutes)} aria-label={`Tout sélectionner, ${titre.toLowerCase()}`}>
          Tout sélectionner
        </button>
        <button type="button" className={LIEN} disabled={!toutes.some((v) => coches.includes(v))} onClick={() => changer([])} aria-label={`Tout désélectionner, ${titre.toLowerCase()}`}>
          Tout désélectionner
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.valeur} title={o.detail} className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-bord-champ px-3 text-sm hover:bg-surface-2 has-checked:border-accent has-checked:bg-accent/10">
            <input
              type="checkbox"
              className="size-4 accent-(--accent)"
              checked={coches.includes(o.valeur)}
              onChange={(e) => changer(toutes.filter((v) => (v === o.valeur ? e.target.checked : coches.includes(v))))}
            />
            {o.libelle}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
