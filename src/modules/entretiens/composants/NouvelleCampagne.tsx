"use client";

import { startTransition, useActionState, useId, useState } from "react";
import { Plus, X } from "lucide-react";
import { service } from "@/core/auth/identite";
import { creerCampagne } from "../donnees/actions";
import { NOM_CAMPAGNE, pluriel, POPULATIONS, TYPES_CAMPAGNE, type ChoixPopulation, type EtatAction, type TypePopulation } from "../donnees/types";
import { BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, CARTE, CHAMP, Retour } from "./commun";

const ETIQUETTE = "mb-1.5 block text-sm font-medium";

/** Bouton « Nouvelle campagne » et son formulaire, refermé après la création. */
export function NouvelleCampagne({ choix, aujourdhui }: { choix: ChoixPopulation; aujourdhui: string }) {
  const id = useId();
  const [ouvert, setOuvert] = useState(false);
  const [debut, setDebut] = useState(aujourdhui);
  const [population, setPopulation] = useState<TypePopulation>("TOUS");
  const [valeur, setValeur] = useState("");
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(async (precedent, f) => {
    const r = await creerCampagne(precedent, f);
    if (r?.ok) {
      setOuvert(false);
      setPopulation("TOUS");
      setValeur("");
    }
    return r;
  }, null);

  const options = population === "SERVICE" ? choix.services : population === "CONTRAT" ? choix.contrats : [];
  const cibles = population === "TOUS" ? choix.total : (options.find((o) => o.code === valeur)?.n ?? 0);

  if (!ouvert)
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Retour etat={etat?.ok ? etat : null} />
        <button type="button" onClick={() => setOuvert(true)} className={`${BOUTON_PRINCIPAL} ml-auto`}>
          <Plus size={16} aria-hidden="true" />
          Nouvelle campagne
        </button>
      </div>
    );

  return (
    <form
      onSubmit={(e) => {
        // Sans `<form action>` : React 19 viderait les champs quand le serveur renvoie une erreur.
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        startTransition(() => envoyer(f));
      }}
      aria-labelledby={`${id}-titre`}
      className={`${CARTE} space-y-4 p-5`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={`${id}-titre`} className="font-titre text-xl font-semibold">Nouvelle campagne</h2>
        <button
          type="button"
          onClick={() => setOuvert(false)}
          aria-label="Fermer le formulaire"
          className="grid size-9 place-items-center rounded-xl text-texte-2 hover:bg-surface-2 hover:text-texte"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor={`${id}-nom`} className={ETIQUETTE}>Nom</label>
          <input
            id={`${id}-nom`}
            name="nom"
            required
            autoFocus
            minLength={NOM_CAMPAGNE.min}
            maxLength={NOM_CAMPAGNE.max}
            placeholder={`Ex. Entretien annuel ${Number(aujourdhui.slice(0, 4)) + 1}`}
            className={CHAMP}
          />
        </div>
        <div>
          <label htmlFor={`${id}-type`} className={ETIQUETTE}>Type</label>
          <select id={`${id}-type`} name="type" className={CHAMP}>
            {Object.entries(TYPES_CAMPAGNE).map(([code, libelle]) => (
              <option key={code} value={code}>{libelle}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-debut`} className={ETIQUETTE}>Date de début</label>
          <input id={`${id}-debut`} name="debut" type="date" required value={debut} onChange={(e) => setDebut(e.target.value)} className={CHAMP} />
        </div>
        <div>
          <label htmlFor={`${id}-cloture`} className={ETIQUETTE}>Date de clôture</label>
          <input id={`${id}-cloture`} name="cloture" type="date" required min={debut > aujourdhui ? debut : aujourdhui} className={CHAMP} />
        </div>
        <div>
          <label htmlFor={`${id}-population`} className={ETIQUETTE}>Population concernée</label>
          <select
            id={`${id}-population`}
            name="population"
            value={population}
            onChange={(e) => {
              setPopulation(e.target.value as TypePopulation);
              setValeur("");
            }}
            className={CHAMP}
          >
            {Object.entries(POPULATIONS).map(([code, libelle]) => (
              <option key={code} value={code}>{libelle}</option>
            ))}
          </select>
        </div>
        {population !== "TOUS" && (
          <div>
            <label htmlFor={`${id}-valeur`} className={ETIQUETTE}>{population === "SERVICE" ? "Service" : "Type de contrat"}</label>
            <select id={`${id}-valeur`} name="valeur" required value={valeur} onChange={(e) => setValeur(e.target.value)} className={CHAMP}>
              <option value="" disabled>Choisir…</option>
              {options.map((o) => (
                <option key={o.code} value={o.code}>
                  {population === "SERVICE" ? service(o.code).libelle : o.code} ({o.n})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      <Retour etat={etat?.ok ? null : etat} />
      <div className="flex flex-wrap items-center justify-end gap-2">
        <p aria-live="polite" className="mr-auto text-sm text-texte-2">
          {cibles > 0 && `${pluriel(cibles, "dossier sera créé", "dossiers seront créés")}, avec le manager de chaque salarié comme évaluateur.`}
        </p>
        <button type="button" onClick={() => setOuvert(false)} className={BOUTON_SECONDAIRE}>Annuler</button>
        <button type="submit" disabled={enCours || cibles === 0} className={BOUTON_PRINCIPAL}>
          {enCours ? "Création…" : "Créer la campagne"}
        </button>
      </div>
    </form>
  );
}
