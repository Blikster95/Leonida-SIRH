"use client";

import { useActionState, useId, useState } from "react";
import { Clock, Info, Pencil, Plus, X } from "lucide-react";
import { enregistrerCycle } from "../donnees/actions";
import { BORNES, formaterNombre, type CycleTravail, type EtatAction } from "../donnees/types";
import { CarteVerre } from "./CarteVerre";
import { surSoumission } from "./soumission";
import { BOUTON_ICONE, BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, CHAMP, Retour, TitreBloc } from "./commun";

/** Onglet Cycles de travail : régimes horaires en cartes, et formulaire d'ajout ou de modification. */
export function Cycles({ cycles }: { cycles: CycleTravail[] }) {
  const id = useId();
  // null : ajout d'un cycle ; sinon cycle en cours de modification.
  const [edition, setEdition] = useState<CycleTravail | null>(null);
  // Change à chaque bascule ajout / modification : le formulaire repart des valeurs du cycle choisi.
  const [version, setVersion] = useState(0);
  const choisir = (c: CycleTravail | null) => {
    setEdition(c);
    setVersion((v) => v + 1);
  };

  return (
    <section aria-labelledby={`${id}-titre`}>
      <TitreBloc
        id={`${id}-titre`}
        icone={<Clock size={20} aria-hidden="true" />}
        titre="Cycles de travail"
        sousTitre="Régimes horaires de l'entreprise et droits RTT associés."
      />
      <p className="mb-4 flex items-start gap-2 rounded-xl border border-bord bg-surface-2/50 px-3 py-2 text-xs text-texte-2">
        <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
        Ces cycles s&apos;appliquent automatiquement aux contrats de l&apos;Administration du personnel et aux compteurs
        de la GTA (RTT, jours de repos du forfait jours).
      </p>
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <ul className="grid content-start gap-3 sm:grid-cols-2">
          {cycles.map((c) => (
            <li key={c.id}>
              <CarteVerre
                className={`flex h-full flex-col p-4 ${edition?.id === c.id ? "outline-2 outline-accent" : ""} ${c.actif ? "" : "opacity-60"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-titre text-base font-semibold break-words">{c.libelle}</h3>
                    <p className="mt-0.5 flex flex-wrap gap-1.5 text-xs text-texte-2">
                      <span className="rounded-full border border-bord bg-surface-2 px-2 py-0.5 font-mono">{c.code}</span>
                      {!c.actif && <span className="rounded-full border border-bord px-2 py-0.5">Inactif</span>}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => choisir(c)}
                    aria-label={`Modifier le cycle ${c.libelle}`}
                    title="Modifier"
                    className={BOUTON_ICONE}
                  >
                    <Pencil size={16} aria-hidden="true" />
                  </button>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-texte-2">Durée</dt>
                    <dd className="font-titre text-xl font-semibold">
                      {c.forfaitJours ? "Forfait jours" : `${formaterNombre(c.heuresHebdo)} h`}
                    </dd>
                    {!c.forfaitJours && <dd className="text-xs text-texte-2">par semaine</dd>}
                  </div>
                  <div>
                    <dt className="text-xs text-texte-2">RTT</dt>
                    <dd className="font-titre text-xl font-semibold">{formaterNombre(c.rttAnnuels)} j</dd>
                    <dd className="text-xs text-texte-2">par an</dd>
                  </div>
                </dl>
              </CarteVerre>
            </li>
          ))}
          {cycles.length === 0 && <li className="text-sm text-texte-2">Aucun cycle de travail paramétré.</li>}
        </ul>

        <CarteVerre className="h-fit p-5">
          <FormulaireCycle key={version} cycle={edition} annuler={() => choisir(null)} />
        </CarteVerre>
      </div>
    </section>
  );
}

function FormulaireCycle({ cycle, annuler }: { cycle: CycleTravail | null; annuler: () => void }) {
  const id = useId();
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(enregistrerCycle, null);
  const [code, setCode] = useState("");
  const [libelle, setLibelle] = useState(cycle?.libelle ?? "");
  const [heures, setHeures] = useState(cycle && !cycle.forfaitJours ? String(cycle.heuresHebdo) : "35");
  const [rtt, setRtt] = useState(cycle ? String(cycle.rttAnnuels) : "0");
  const [forfait, setForfait] = useState(cycle?.forfaitJours ?? false);
  const [actif, setActif] = useState(cycle?.actif ?? true);

  // Après un ajout réussi : formulaire vidé (une fois par réponse du serveur).
  const [jetonTraite, setJetonTraite] = useState<number | null>(null);
  if (etat?.ok && etat.jeton !== jetonTraite) {
    setJetonTraite(etat.jeton);
    if (!cycle) {
      setCode("");
      setLibelle("");
      setHeures("35");
      setRtt("0");
      setForfait(false);
    }
  }

  const creation = cycle === null;
  const h = BORNES.heuresHebdo;
  const r = BORNES.rttAnnuels;

  return (
    <form onSubmit={surSoumission(envoyer)} className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="flex items-center gap-2 font-titre text-base font-semibold">
          {creation ? <Plus size={18} aria-hidden="true" /> : <Pencil size={16} aria-hidden="true" />}
          {creation ? "Ajouter un cycle" : `Modifier « ${cycle.code} »`}
        </h3>
        {!creation && (
          <button type="button" onClick={annuler} aria-label="Annuler la modification" title="Annuler" className={BOUTON_ICONE}>
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {!creation && <input type="hidden" name="id" value={cycle.id} />}

      {creation && (
        <div>
          <label htmlFor={`${id}-code`} className="mb-1.5 block text-sm font-medium">
            Code
          </label>
          <input
            id={`${id}-code`}
            name="code"
            required
            maxLength={30}
            pattern="[A-Za-z0-9_]{2,30}"
            placeholder="Ex. 37H30"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ""))}
            aria-describedby={`${id}-code-aide`}
            className={`${CHAMP} font-mono`}
          />
          <p id={`${id}-code-aide`} className="mt-1 text-xs text-texte-2">
            Majuscules, chiffres et « _ ». Il ne pourra plus être modifié.
          </p>
        </div>
      )}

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
          placeholder="Ex. Temps plein 37h30"
          value={libelle}
          onChange={(e) => setLibelle(e.target.value)}
          className={CHAMP}
        />
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="forfaitJours"
          checked={forfait}
          onChange={(e) => setForfait(e.target.checked)}
          className="size-4 accent-[#6647c1]"
        />
        Forfait jours (pas de décompte horaire)
      </label>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${id}-heures`} className="mb-1.5 block text-sm font-medium">
            Heures / semaine
          </label>
          <input
            id={`${id}-heures`}
            name="heuresHebdo"
            type="number"
            inputMode="decimal"
            min={h.min}
            max={h.max}
            step={0.01}
            required={!forfait}
            disabled={forfait}
            value={forfait ? "" : heures}
            placeholder={forfait ? "—" : undefined}
            onChange={(e) => setHeures(e.target.value)}
            className={`${CHAMP} disabled:opacity-50`}
          />
        </div>
        <div>
          <label htmlFor={`${id}-rtt`} className="mb-1.5 block text-sm font-medium">
            RTT / an (j)
          </label>
          <input
            id={`${id}-rtt`}
            name="rttAnnuels"
            type="number"
            inputMode="decimal"
            min={r.min}
            max={r.max}
            step={0.5}
            required
            value={rtt}
            onChange={(e) => setRtt(e.target.value)}
            className={CHAMP}
          />
        </div>
      </div>

      {!creation && (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" name="actif" checked={actif} onChange={(e) => setActif(e.target.checked)} className="size-4 accent-[#6647c1]" />
          Cycle actif
        </label>
      )}

      <Retour etat={etat} />

      <div className="flex flex-wrap justify-end gap-2">
        {!creation && (
          <button type="button" onClick={annuler} className={BOUTON_SECONDAIRE}>
            Annuler
          </button>
        )}
        <button type="submit" disabled={enCours || libelle.trim().length < BORNES.libelle.min || (creation && code.length < 2)} className={BOUTON_PRINCIPAL}>
          {enCours ? "Enregistrement…" : creation ? "Ajouter le cycle" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
