"use client";

import { useId } from "react";
import { Plus, Trash2 } from "lucide-react";
import { formaterDate, formaterPoids, OBJECTIFS, poidsComplets, sommePoids, type Objectif, type ObjectifSuivi } from "../donnees/types";
import { BadgeObjectif, BOUTON_SECONDAIRE, CHAMP } from "./commun";
import { ZONE } from "./Section";
import { SuiviObjectif } from "./SuiviObjectif";

/** Objectif en cours de saisie ; `cle` identifie la ligne à l'écran. */
export type ObjectifSaisi = Objectif & { cle: string };
export const nouvelObjectif = (cle: string): ObjectifSaisi => ({ cle, intitule: "", indicateur: "", echeance: "", poids: null });

const ETIQUETTE = "mb-1 block text-xs font-medium text-texte-2";

/** Total des poids, vert à 100 % exactement. */
function Total({ objectifs }: { objectifs: Objectif[] }) {
  const total = sommePoids(objectifs);
  const juste = poidsComplets(objectifs);
  return (
    <div className="min-w-48 grow">
      <p aria-live="polite" className="mb-1 text-sm">
        Total des poids : <span className={`font-semibold tabular-nums ${juste ? "" : "text-alerte"}`}>{formaterPoids(total)}</span>
        {!juste && <span className="text-texte-2"> · 100 % attendus</span>}
      </p>
      <div aria-hidden="true" className="h-1.5 max-w-sm overflow-hidden rounded-full bg-surface-2">
        <div
          className={`h-full rounded-full ${juste ? "bg-[#2ec48f]" : total > 100 ? "bg-erreur" : "bg-(image:--degrade)"}`}
          style={{ width: `${Math.min(100, total)}%` }}
        />
      </div>
    </div>
  );
}

/** Section 3 en lecture seule ; `suivi` : identifiant du dossier signé dont l'avancement des objectifs se suit. */
export function ObjectifsLecture({ objectifs, suivi }: { objectifs: ObjectifSuivi[]; suivi: number | null }) {
  if (objectifs.length === 0) return <p className="text-sm text-texte-2">Aucun objectif renseigné.</p>;
  return (
    <div className="space-y-4">
      <ol className="space-y-3">
        {objectifs.map((o, i) => (
          <li key={o.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 rounded-xl border border-bord p-4">
            <div className="min-w-56 grow basis-0">
              <p className="text-sm font-semibold break-words">{i + 1}. {o.intitule}</p>
              <p className="mt-1 text-sm break-words whitespace-pre-wrap text-texte-2">Indicateur : {o.indicateur || "non renseigné"}</p>
              <p className="text-sm text-texte-2">Échéance : {o.echeance ? formaterDate(o.echeance) : "non renseignée"}</p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <p className="font-titre text-xl font-semibold tabular-nums">{o.poids === null ? "–" : formaterPoids(o.poids)}</p>
              {suivi !== null && <BadgeObjectif statut={o.statut} />}
            </div>
            {suivi !== null && <SuiviObjectif dossier={suivi} objectif={o} />}
          </li>
        ))}
      </ol>
      <Total objectifs={objectifs} />
    </div>
  );
}

/** Section 3 en saisie : 3 à 5 objectifs, somme des poids affichée en temps réel. */
export function ObjectifsSaisie({ objectifs, onChange }: { objectifs: ObjectifSaisi[]; onChange: (o: ObjectifSaisi[]) => void }) {
  const id = useId();
  const modifier = (cle: string, champ: Partial<Objectif>) => onChange(objectifs.map((o) => (o.cle === cle ? { ...o, ...champ } : o)));
  return (
    <div className="space-y-4">
      <ol className="space-y-3">
        {objectifs.map((o, i) => (
          <li key={o.cle} className="rounded-xl border border-bord p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">Objectif {i + 1}</p>
              <button
                type="button"
                onClick={() => onChange(objectifs.filter((x) => x.cle !== o.cle))}
                aria-label={`Supprimer l'objectif ${i + 1}`}
                className="grid size-8 place-items-center rounded-lg text-texte-2 hover:bg-surface-2 hover:text-erreur"
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_11rem_8rem]">
              <div>
                <label htmlFor={`${id}-${o.cle}-i`} className={ETIQUETTE}>Intitulé</label>
                <input
                  id={`${id}-${o.cle}-i`}
                  value={o.intitule}
                  maxLength={OBJECTIFS.intituleMax}
                  onChange={(e) => modifier(o.cle, { intitule: e.target.value })}
                  className={CHAMP}
                />
              </div>
              <div>
                <label htmlFor={`${id}-${o.cle}-e`} className={ETIQUETTE}>Échéance</label>
                <input
                  id={`${id}-${o.cle}-e`}
                  type="date"
                  value={o.echeance}
                  onChange={(e) => modifier(o.cle, { echeance: e.target.value })}
                  className={CHAMP}
                />
              </div>
              <div>
                <label htmlFor={`${id}-${o.cle}-p`} className={ETIQUETTE}>Poids (%)</label>
                <input
                  id={`${id}-${o.cle}-p`}
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  inputMode="decimal"
                  value={o.poids ?? ""}
                  onChange={(e) => modifier(o.cle, { poids: e.target.value === "" ? null : Number(e.target.value) })}
                  className={CHAMP}
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor={`${id}-${o.cle}-k`} className={ETIQUETTE}>Indicateur de réussite</label>
                <textarea
                  id={`${id}-${o.cle}-k`}
                  rows={2}
                  value={o.indicateur}
                  maxLength={OBJECTIFS.indicateurMax}
                  onChange={(e) => modifier(o.cle, { indicateur: e.target.value })}
                  className={ZONE}
                />
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Total objectifs={objectifs} />
        <button
          type="button"
          disabled={objectifs.length >= OBJECTIFS.max}
          onClick={() => onChange([...objectifs, nouvelObjectif(`n${Date.now()}`)])}
          className={`${BOUTON_SECONDAIRE} border border-bord-champ disabled:opacity-50`}
        >
          <Plus size={16} aria-hidden="true" />
          Ajouter un objectif
        </button>
      </div>
    </div>
  );
}
