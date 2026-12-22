import type { DetailJdr } from "../donnees/reglesRepos";
import { formaterNombre } from "../donnees/types";

/** Détail du calcul annuel des JDR (`detailJdr`) : info-bulle de la carte JDR. */
export function CalculJdr({ d }: { d: DetailJdr }) {
  const lignes = [
    { libelle: `Jours calendaires ${d.annee}`, valeur: d.calendaires },
    { libelle: "Week-ends", valeur: -d.weekEnds },
    { libelle: "Fériés tombant un jour ouvré", valeur: -d.feriesOuvres },
    { libelle: "Congés payés (ouvrés)", valeur: -d.cp },
    { libelle: "Forfait annuel", valeur: -d.forfait },
  ];
  return (
    <div className="text-xs text-texte-2">
      <dl className="space-y-0.5 tabular-nums">
        {lignes.map((l) => (
          <div key={l.libelle} className="flex items-baseline justify-between gap-3">
            <dt>{l.libelle}</dt>
            <dd className="whitespace-nowrap">{l.valeur < 0 ? `− ${formaterNombre(-l.valeur)}` : formaterNombre(l.valeur)}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 border-t border-bord pt-1 font-medium text-texte">
          <dt>JDR pour une année complète</dt>
          <dd className="whitespace-nowrap">= {formaterNombre(d.total)} j</dd>
        </div>
      </dl>
      <p className="mt-1.5">
        Formule valable pour un forfait temps plein (ex. 218 j), au prorata des jours de l’année en cas d’entrée ou de changement de cycle.
      </p>
    </div>
  );
}
