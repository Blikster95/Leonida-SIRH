"use client";

import { useActionState, useId, useState } from "react";
import { AlertTriangle, Clock, Info, Pencil, Plus, X } from "lucide-react";
import { enregistrerCycle } from "../donnees/actions";
import { totalJdr, type BaseJdr } from "../donnees/calendrier";
import {
  BORNES_HORAIRE,
  FORFAIT_ANNUEL_DEFAUT,
  controlerHoraire,
  decrireHoraire,
  decrirePlageFixe,
  heuresSemaine,
  type HoraireCycle,
} from "../donnees/horaires";
import { BORNES, formaterNombre, type CycleTravail, type EtatAction } from "../donnees/types";
import { CarteVerre } from "./CarteVerre";
import { surSoumission } from "./soumission";
import { BOUTON_ICONE, BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, CHAMP, Retour, TitreBloc } from "./commun";

/**
 * Sous-onglet « Cycles & Horaires collectifs » : régimes horaires en cartes, et formulaire d'ajout ou de modification.
 * `baseJdr` : calcul de l'année en cours, d'où se déduisent les JDR de chaque forfait jours.
 */
export function Cycles({ cycles, baseJdr }: { cycles: CycleTravail[]; baseJdr: BaseJdr }) {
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
        titre="Cycles & Horaires collectifs"
        sousTitre="Régimes horaires de l'entreprise, horaire affiché aux salariés, droits RTT et forfait annuel."
      />
      <p className="mb-4 flex items-start gap-2 rounded-xl border border-bord bg-surface-2/50 px-3 py-2 text-xs text-texte-2">
        <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
        Ces cycles s&apos;appliquent automatiquement aux contrats de l&apos;Administration du personnel et aux compteurs
        de la GTA (RTT, jours de repos du forfait jours).
      </p>
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <ul data-tour="param-gta-cycles" className="scroll-mt-20 grid content-start gap-3 sm:grid-cols-2">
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
                  {c.forfaitJours ? (
                    <div>
                      <dt className="text-xs text-texte-2">JDR {baseJdr.annee}</dt>
                      <dd className="font-titre text-xl font-semibold">
                        {formaterNombre(totalJdr(baseJdr, c.joursForfait ?? FORFAIT_ANNUEL_DEFAUT))} j
                      </dd>
                      <dd className="text-xs text-texte-2">calculés</dd>
                    </div>
                  ) : (
                    <div>
                      <dt className="text-xs text-texte-2">RTT</dt>
                      <dd className="font-titre text-xl font-semibold">{formaterNombre(c.rttAnnuels)} j</dd>
                      <dd className="text-xs text-texte-2">par an</dd>
                    </div>
                  )}
                </dl>
                <div className="mt-3 space-y-1.5 border-t border-bord pt-3">
                  <p className="text-sm">{decrireHoraire(c.forfaitJours, c) ?? "Aucun horaire collectif renseigné"}</p>
                  <PlageFixe c={c} />
                  {c.forfaitJours ? (
                    <CalculJdr base={baseJdr} forfait={c.joursForfait ?? FORFAIT_ANNUEL_DEFAUT} />
                  ) : (
                    <DureeHebdo horaire={c} heuresHebdo={c.heuresHebdo} />
                  )}
                </div>
              </CarteVerre>
            </li>
          ))}
          {cycles.length === 0 && <li className="text-sm text-texte-2">Aucun cycle de travail paramétré.</li>}
        </ul>

        <CarteVerre data-tour="param-gta-cycle-formulaire" className="scroll-mt-20 h-fit p-5">
          <FormulaireCycle key={version} cycle={edition} annuler={() => choisir(null)} />
        </CarteVerre>
      </div>
    </section>
  );
}

function PlageFixe({ c }: { c: CycleTravail }) {
  const plage = decrirePlageFixe(c.forfaitJours, c);
  return plage && <p className="text-xs text-texte-2">{plage}</p>;
}

/** Durée hebdomadaire de l'horaire collectif, signalée si elle diffère de celle du cycle. */
function DureeHebdo({ horaire, heuresHebdo }: { horaire: Pick<HoraireCycle, "heureDebut" | "heureFin" | "pauseMin">; heuresHebdo: number }) {
  const heures = heuresSemaine(horaire);
  if (heures === null || !Number.isFinite(heures)) return null;
  const ecart = Math.abs(heures - heuresHebdo) > 0.01;
  return (
    <p className={`flex items-start gap-1.5 text-xs ${ecart ? "text-alerte" : "text-texte-2"}`}>
      {ecart && <AlertTriangle size={14} aria-hidden="true" className="mt-px shrink-0" />}
      {`Soit ${formaterNombre(heures)} h sur 5 jours${ecart ? `, pour un cycle de ${formaterNombre(heuresHebdo)} h` : ""}`}
    </p>
  );
}

/** Détail du calcul légal des JDR d'une année complète (même formule que les compteurs de la GTA). */
function CalculJdr({ base: b, forfait }: { base: BaseJdr; forfait: number }) {
  const lignes = [
    { libelle: `Jours calendaires ${b.annee}`, valeur: formaterNombre(b.calendaires) },
    { libelle: "Week-ends", valeur: `− ${b.weekEnds}` },
    { libelle: "Fériés tombant un jour ouvré", valeur: `− ${b.feriesOuvres}` },
    { libelle: "Congés payés (ouvrés)", valeur: `− ${b.cp}` },
    { libelle: "Forfait annuel", valeur: `− ${formaterNombre(forfait)}` },
  ];
  return (
    <div className="text-xs text-texte-2">
      <dl className="space-y-0.5 tabular-nums">
        {lignes.map((l) => (
          <div key={l.libelle} className="flex items-baseline justify-between gap-3">
            <dt>{l.libelle}</dt>
            <dd className="whitespace-nowrap">{l.valeur}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 border-t border-bord pt-1 font-medium text-texte">
          <dt>JDR pour une année complète</dt>
          <dd className="whitespace-nowrap">= {formaterNombre(totalJdr(b, forfait))} j</dd>
        </div>
      </dl>
      <p className="mt-1.5">Formule valable pour un forfait temps plein, au prorata en cas d&apos;entrée ou de changement de cycle.</p>
    </div>
  );
}

function ChampHeure({ nom, libelle, valeur, onChange }: { nom: string; libelle: string; valeur: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {libelle}
      </label>
      <input id={id} name={nom} type="time" value={valeur} onChange={(e) => onChange(e.target.value)} className={CHAMP} />
    </div>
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
  const [debut, setDebut] = useState(cycle?.heureDebut ?? "");
  const [fin, setFin] = useState(cycle?.heureFin ?? "");
  const [pause, setPause] = useState(String(cycle?.pauseMin ?? 60));
  const [fixeDebut, setFixeDebut] = useState(cycle?.plageFixeDebut ?? "");
  const [fixeFin, setFixeFin] = useState(cycle?.plageFixeFin ?? "");
  const [jours, setJours] = useState(String(cycle?.joursForfait ?? FORFAIT_ANNUEL_DEFAUT));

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
      setDebut("");
      setFin("");
      setPause("60");
      setFixeDebut("");
      setFixeFin("");
      setJours(String(FORFAIT_ANNUEL_DEFAUT));
    }
  }

  const creation = cycle === null;
  const h = BORNES.heuresHebdo;
  const r = BORNES.rttAnnuels;
  const horaire: HoraireCycle = {
    joursForfait: forfait ? Number(jours || NaN) : null,
    heureDebut: debut || null,
    heureFin: fin || null,
    pauseMin: Number(pause || NaN),
    plageFixeDebut: fixeDebut || null,
    plageFixeFin: fixeFin || null,
  };
  const erreursHoraire = controlerHoraire(forfait, horaire);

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

      {forfait ? (
        <div>
          <label htmlFor={`${id}-jours`} className="mb-1.5 block text-sm font-medium">
            Jours travaillés par an
          </label>
          <input
            id={`${id}-jours`}
            name="joursForfait"
            type="number"
            inputMode="numeric"
            min={BORNES_HORAIRE.forfait.min}
            max={BORNES_HORAIRE.forfait.max}
            step={1}
            required
            value={jours}
            onChange={(e) => setJours(e.target.value)}
            className={CHAMP}
          />
          <p className="mt-1 text-xs text-texte-2">
            Les JDR de l&apos;année en cours des salariés de ce cycle sont recalculés avec cette valeur.
          </p>
        </div>
      ) : (
        <>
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
                required
                value={heures}
                onChange={(e) => setHeures(e.target.value)}
                className={CHAMP}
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
            <ChampHeure nom="heureDebut" libelle="Début de journée" valeur={debut} onChange={setDebut} />
            <ChampHeure nom="heureFin" libelle="Fin de journée" valeur={fin} onChange={setFin} />
          </div>
          <div>
            <label htmlFor={`${id}-pause`} className="mb-1.5 block text-sm font-medium">
              Pause déjeuner (minutes)
            </label>
            <input
              id={`${id}-pause`}
              name="pauseMin"
              type="number"
              inputMode="numeric"
              min={BORNES_HORAIRE.pause.min}
              max={BORNES_HORAIRE.pause.max}
              step={1}
              required
              value={pause}
              onChange={(e) => setPause(e.target.value)}
              className={CHAMP}
            />
          </div>
          <DureeHebdo horaire={horaire} heuresHebdo={Number(heures.replace(",", "."))} />
          <fieldset>
            <legend className="mb-1.5 text-xs text-texte-2">Plage fixe de présence (facultatif)</legend>
            <div className="grid grid-cols-2 gap-3">
              <ChampHeure nom="plageFixeDebut" libelle="Début de plage" valeur={fixeDebut} onChange={setFixeDebut} />
              <ChampHeure nom="plageFixeFin" libelle="Fin de plage" valeur={fixeFin} onChange={setFixeFin} />
            </div>
          </fieldset>
        </>
      )}

      {!creation && (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" name="actif" checked={actif} onChange={(e) => setActif(e.target.checked)} className="size-4 accent-[#6647c1]" />
          Cycle actif
        </label>
      )}

      {erreursHoraire.length > 0 ? <p className="text-sm text-erreur">{erreursHoraire.join(" ")}</p> : <Retour etat={etat} />}

      <div className="flex flex-wrap justify-end gap-2">
        {!creation && (
          <button type="button" onClick={annuler} className={BOUTON_SECONDAIRE}>
            Annuler
          </button>
        )}
        <button type="submit" disabled={enCours || erreursHoraire.length > 0 || libelle.trim().length < BORNES.libelle.min || (creation && code.length < 2)} className={BOUTON_PRINCIPAL}>
          {enCours ? "Enregistrement…" : creation ? "Ajouter le cycle" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}
