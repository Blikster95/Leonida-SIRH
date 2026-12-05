"use client";

import { useActionState, useId, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ajouterJourFerie, supprimerJourFerie } from "../../donnees/actionsParametrage";
import type { EtatAction } from "../../donnees/types";
import { BORNES } from "../../donnees/typesParametrage";
import { surSoumission } from "../soumission";
import { BOUTON_ICONE, BOUTON_PRINCIPAL, CHAMP, Retour } from "./commun";

const NATURES = [
  { cle: "PONT", libelle: "Pont / fermeture employeur" },
  { cle: "FERIE", libelle: "Jour férié supplémentaire" },
] as const;

/** Formulaire d'ajout d'un jour non travaillé dans l'année affichée. */
export function AjoutJour({ annee }: { annee: number }) {
  const id = useId();
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(ajouterJourFerie, null);
  const [date, setDate] = useState("");
  const [libelle, setLibelle] = useState("");
  const [nature, setNature] = useState<(typeof NATURES)[number]["cle"]>("PONT");

  const [jetonTraite, setJetonTraite] = useState<number | null>(null);
  if (etat?.ok && etat.jeton !== jetonTraite) {
    setJetonTraite(etat.jeton);
    setDate("");
    setLibelle("");
  }

  return (
    <form onSubmit={surSoumission(envoyer)} className="space-y-4">
      <h3 className="flex items-center gap-2 font-titre text-base font-semibold">
        <Plus size={18} aria-hidden="true" />
        Ajouter un jour en {annee}
      </h3>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Nature</legend>
        <div className="flex flex-wrap gap-2">
          {NATURES.map((n) => (
            <label
              key={n.cle}
              className="cursor-pointer rounded-full border border-bord-champ px-3 py-1.5 text-sm text-texte-2 has-checked:border-transparent has-checked:bg-(image:--degrade) has-checked:font-medium has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input type="radio" name="nature" value={n.cle} checked={nature === n.cle} onChange={() => setNature(n.cle)} className="sr-only" />
              {n.libelle}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${id}-date`} className="mb-1.5 block text-sm font-medium">
          Date
        </label>
        <input
          id={`${id}-date`}
          name="date"
          type="date"
          required
          min={`${annee}-01-01`}
          max={`${annee}-12-31`}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={CHAMP}
        />
      </div>

      <div>
        <label htmlFor={`${id}-libelle`} className="mb-1.5 block text-sm font-medium">
          Libellé
        </label>
        <input
          id={`${id}-libelle`}
          name="libelle"
          required
          minLength={BORNES.libelle.min}
          maxLength={BORNES.libelle.max}
          placeholder={nature === "PONT" ? "Ex. Pont de l'Ascension" : "Ex. Saint-Étienne (Alsace-Moselle)"}
          value={libelle}
          onChange={(e) => setLibelle(e.target.value)}
          className={CHAMP}
        />
      </div>

      <Retour etat={etat} />

      <div className="flex justify-end">
        <button type="submit" disabled={enCours || !date || libelle.trim().length < BORNES.libelle.min} className={BOUTON_PRINCIPAL}>
          {enCours ? "Ajout…" : "Ajouter au calendrier"}
        </button>
      </div>
    </form>
  );
}

/** Suppression d'un pont, d'une fermeture ou d'un férié ajouté, après confirmation. */
export function SupprimerJour({ id, description }: { id: number; description: string }) {
  return (
    <form
      action={supprimerJourFerie}
      onSubmit={(e) => {
        if (!window.confirm(`Retirer le ${description} du calendrier ? Il redeviendra un jour ouvré.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button type="submit" aria-label={`Supprimer le ${description}`} title="Supprimer" className={`${BOUTON_ICONE} hover:text-erreur`}>
        <Trash2 size={16} aria-hidden="true" />
      </button>
    </form>
  );
}
