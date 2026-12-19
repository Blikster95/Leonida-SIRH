"use client";

import { useActionState, useId, useState } from "react";
import { Plus, Save, Trash2, TrendingUp } from "lucide-react";
import { enregistrerMajoration, supprimerMajoration } from "../donnees/actionsGta";
import type { EtatAction } from "../donnees/types";
import { BORNES_GTA, COMPENSATIONS, LIBELLES_COMPENSATION, type Compensation, type RegleMajoration } from "../donnees/typesGta";
import { CarteVerre } from "./CarteVerre";
import { surSoumission } from "./soumission";
import { BOUTON_ICONE, BOUTON_PRINCIPAL, CHAMP, Retour, TitreBloc } from "./commun";

const CHAMP_TABLE = `${CHAMP} h-9`;

/**
 * Tableau éditable des tranches de majoration. Chaque ligne a son propre formulaire
 * (champs rattachés par l'attribut `form`, un <form> ne pouvant pas envelopper une ligne de tableau).
 */
export function Majorations({ regles }: { regles: RegleMajoration[] }) {
  const id = useId();
  return (
    <section aria-labelledby={`${id}-titre`}>
      <TitreBloc
        id={`${id}-titre`}
        icone={<TrendingUp size={20} aria-hidden="true" />}
        titre="Majoration des heures supplémentaires"
        sousTitre="Taux appliqués par tranche d'heures et mode de compensation."
      />
      <CarteVerre data-tour="param-gta-majorations" className="scroll-mt-20 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-separate border-spacing-0 text-sm">
          <caption className="sr-only">Tranches de majoration des heures supplémentaires, modifiables ligne par ligne</caption>
          <thead>
            <tr className="text-left text-xs text-texte-2">
              <th scope="col" className="border-b border-bord px-4 py-2.5 font-medium">
                Tranche
              </th>
              <th scope="col" className="w-36 border-b border-bord px-2 py-2.5 font-medium">
                Majoration (%)
              </th>
              <th scope="col" className="w-52 border-b border-bord px-2 py-2.5 font-medium">
                Compensation
              </th>
              <th scope="col" className="w-28 border-b border-bord px-4 py-2.5 text-right font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {regles.map((r) => (
              <Ligne key={r.id} regle={r} />
            ))}
            <Ligne regle={null} />
          </tbody>
        </table>
      </CarteVerre>
      <p className="mt-2 text-xs text-texte-2">
        Repos compensateur : les heures majorées alimentent le compteur de récupération. Paiement : elles sont versées en
        paie.
      </p>
    </section>
  );
}

/** Ligne existante (enregistrer, supprimer) ou dernière ligne d'ajout (`regle` null). */
function Ligne({ regle }: { regle: RegleMajoration | null }) {
  const idForm = useId();
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(enregistrerMajoration, null);
  const [tranche, setTranche] = useState(regle?.tranche ?? "");
  const [taux, setTaux] = useState(regle ? String(regle.taux) : "");
  const [compensation, setCompensation] = useState<Compensation>(regle?.compensation ?? "RECUPERATION");

  // Après un ajout réussi : ligne d'ajout vidée (une fois par réponse du serveur).
  const [jetonTraite, setJetonTraite] = useState<number | null>(null);
  if (etat?.ok && etat.jeton !== jetonTraite) {
    setJetonTraite(etat.jeton);
    if (!regle) {
      setTranche("");
      setTaux("");
      setCompensation("RECUPERATION");
    }
  }

  const ajout = regle === null;
  const modifiee = !regle || tranche !== regle.tranche || Number(taux.replace(",", ".")) !== regle.taux || compensation !== regle.compensation;
  const pret = tranche.trim().length >= BORNES_GTA.libelle.min && taux.trim() !== "" && modifiee;
  const nom = ajout ? "nouvelle tranche" : `tranche « ${regle.tranche} »`;

  return (
    <>
      <tr className={ajout ? "bg-surface-2/40" : "hover:bg-surface-2/40"}>
        <td className="border-b border-bord px-4 py-2">
          <input
            form={idForm}
            name="tranche"
            aria-label={`Intitulé, ${nom}`}
            required
            minLength={BORNES_GTA.libelle.min}
            maxLength={BORNES_GTA.libelle.max}
            placeholder={ajout ? "Nouvelle tranche (ex. Au-delà de la 48e heure)" : undefined}
            value={tranche}
            onChange={(e) => setTranche(e.target.value)}
            className={CHAMP_TABLE}
          />
        </td>
        <td className="border-b border-bord px-2 py-2">
          <div className="flex items-center gap-1.5">
            <span aria-hidden="true" className="text-texte-2">
              +
            </span>
            <input
              form={idForm}
              name="taux"
              type="number"
              inputMode="decimal"
              aria-label={`Taux de majoration en pourcentage, ${nom}`}
              required
              min={BORNES_GTA.taux.min}
              max={BORNES_GTA.taux.max}
              step={0.01}
              placeholder={ajout ? "25" : undefined}
              value={taux}
              onChange={(e) => setTaux(e.target.value)}
              className={CHAMP_TABLE}
            />
          </div>
        </td>
        <td className="border-b border-bord px-2 py-2">
          <select
            form={idForm}
            name="compensation"
            aria-label={`Mode de compensation, ${nom}`}
            value={compensation}
            onChange={(e) => setCompensation(e.target.value as Compensation)}
            className={CHAMP_TABLE}
          >
            {COMPENSATIONS.map((c) => (
              <option key={c} value={c}>
                {LIBELLES_COMPENSATION[c]}
              </option>
            ))}
          </select>
        </td>
        <td className="border-b border-bord px-4 py-2">
          <div className="flex items-center justify-end gap-1">
            <form id={idForm} onSubmit={surSoumission(envoyer)}>
              {regle && <input type="hidden" name="id" value={regle.id} />}
              {ajout ? (
                <button type="submit" disabled={!pret || enCours} className={`${BOUTON_PRINCIPAL} h-9 px-3`}>
                  <Plus size={16} aria-hidden="true" />
                  Ajouter
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!pret || enCours}
                  aria-label={`Enregistrer la ${nom}`}
                  title="Enregistrer"
                  className={`${BOUTON_ICONE} ${pret ? "text-accent" : ""}`}
                >
                  <Save size={16} aria-hidden="true" />
                </button>
              )}
            </form>
            {regle && (
              <form
                action={supprimerMajoration}
                onSubmit={(e) => {
                  if (!window.confirm(`Supprimer la ${nom} ?`)) e.preventDefault();
                }}
              >
                <input type="hidden" name="id" value={regle.id} />
                <button type="submit" aria-label={`Supprimer la ${nom}`} title="Supprimer" className={`${BOUTON_ICONE} hover:text-erreur`}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </form>
            )}
          </div>
        </td>
      </tr>
      {etat && (
        <tr>
          <td colSpan={4} className="border-b border-bord px-4 py-2">
            <Retour etat={etat} />
          </td>
        </tr>
      )}
    </>
  );
}
