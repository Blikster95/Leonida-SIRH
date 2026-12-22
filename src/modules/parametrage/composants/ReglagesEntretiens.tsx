"use client";

import { useActionState, useId, useState } from "react";
import { CalendarCheck, Grid3x3, Save, SlidersHorizontal } from "lucide-react";
import { enregistrerDelais, enregistrerEchelles, enregistrerSeuils } from "../donnees/actionsEntretiens";
import type { EtatAction } from "../donnees/types";
import { BORNES_ENTRETIENS, NOTES, type Libelles, type ParametresEntretiens } from "../donnees/typesEntretiens";
import { CarteVerre } from "./CarteVerre";
import { surSoumission } from "./soumission";
import { BOUTON_PRINCIPAL, CHAMP, Retour, TitreBloc } from "./commun";

type Props = { parametres: ParametresEntretiens };
type Action = (p: EtatAction, f: FormData) => Promise<EtatAction>;

/** Formulaire de réglages : contenu, message de retour et bouton d'enregistrement. */
function Formulaire({ action, invalide = false, children }: { action: Action; invalide?: boolean; children: React.ReactNode }) {
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(action, null);
  return (
    <form onSubmit={surSoumission(envoyer)} className="space-y-4">
      {children}
      <div className="flex flex-wrap items-center justify-end gap-4">
        <Retour etat={etat} />
        <button type="submit" disabled={enCours || invalide} className={BOUTON_PRINCIPAL}>
          <Save size={16} aria-hidden="true" />
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    </form>
  );
}

function ChampsNiveaux({ titre, prefixe, libelles }: { titre: string; prefixe: string; libelles: Libelles }) {
  const b = BORNES_ENTRETIENS.libelleNote;
  return (
    <CarteVerre className="p-5">
      <fieldset className="space-y-3">
        <legend className="mb-3 font-titre text-base font-semibold">{titre}</legend>
        {NOTES.map((n) => (
          <label key={n} className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-sm font-semibold tabular-nums">{n}</span>
            <span className="sr-only">Libellé du niveau {n}</span>
            <input name={`${prefixe}${n}`} required minLength={b.min} maxLength={b.max} defaultValue={libelles[n] ?? ""} className={CHAMP} />
          </label>
        ))}
      </fieldset>
    </CarteVerre>
  );
}

/** Libellés de l'échelle 1 à 5 et de l'évaluation globale, conversion des notes sur 10. */
export function Echelles({ parametres: p }: Props) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <TitreBloc
        id={id}
        icone={<SlidersHorizontal size={20} aria-hidden="true" />}
        titre="Échelles & libellés"
        sousTitre={`Notes de 1 à ${p.echelleMax}, de la plus basse à la plus haute.`}
      />
      <Formulaire action={enregistrerEchelles}>
        <div data-tour="param-entretiens-echelles" className="scroll-mt-20 grid gap-4 md:grid-cols-2">
          <ChampsNiveaux titre="Notes de compétence" prefixe="note" libelles={p.libellesNotes} />
          <ChampsNiveaux titre="Évaluation globale" prefixe="eval" libelles={p.libellesEval} />
        </div>
        <CarteVerre className="p-5">
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" role="switch" name="mapping" defaultChecked={p.mappingSur10} className="mt-0.5 size-4 accent-[#6647c1]" />
            <span>
              <span className="font-medium">Conversion des notes sur 10</span>
              <span className="block text-xs text-texte-2">
                Une note de 4 sur 5 vaut 8 sur 10, pour la comparer aux notes de la Formation et du Recrutement.
              </span>
            </span>
          </label>
        </CarteVerre>
      </Formulaire>
    </section>
  );
}

/** Seuils de la matrice 9-box : niveau de performance de chaque note, aperçu mis à jour pendant la saisie. */
export function Matrice({ parametres: p }: Props) {
  const id = useId();
  const [faible, setFaible] = useState(p.seuils.performance.faible_max);
  const [moyen, setMoyen] = useState(p.seuils.performance.moyen_max);
  const invalide = faible >= moyen;
  const niveau = (n: number) => (n <= faible ? "Faible" : n <= moyen ? "Moyen" : "Élevé");
  return (
    <section aria-labelledby={id}>
      <TitreBloc
        id={id}
        icone={<Grid3x3 size={20} aria-hidden="true" />}
        titre="Matrice 9-box"
        sousTitre="Correspondance entre les notes et les 3 niveaux de performance et de potentiel."
      />
      <Formulaire action={enregistrerSeuils} invalide={invalide}>
        <div data-tour="param-entretiens-matrice" className="scroll-mt-20 grid gap-4 md:grid-cols-2">
          <CarteVerre className="space-y-4 p-5">
            <h3 className="font-titre text-base font-semibold">Performance (évaluation globale)</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">
                Faible jusqu&apos;à la note
                <select name="faibleMax" value={faible} onChange={(e) => setFaible(Number(e.target.value))} className={`${CHAMP} mt-1.5 font-normal`}>
                  {[1, 2, 3].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">
                Moyen jusqu&apos;à la note
                <select name="moyenMax" value={moyen} onChange={(e) => setMoyen(Number(e.target.value))} className={`${CHAMP} mt-1.5 font-normal`}>
                  {[2, 3, 4].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            </div>
            {invalide ? (
              <p role="alert" className="text-sm text-erreur">Le seuil « Moyen » doit être supérieur au seuil « Faible ».</p>
            ) : (
              <Correspondance lignes={NOTES.map((n) => [`${n} · ${p.libellesEval[n] ?? ""}`, niveau(n)])} />
            )}
          </CarteVerre>
          <CarteVerre className="space-y-4 p-5">
            <h3 className="font-titre text-base font-semibold">Potentiel (estimé par le service RH)</h3>
            <p className="text-sm text-texte-2">Noté de 1 à 3 : chaque note correspond à un niveau, sans seuil à régler.</p>
            <Correspondance lignes={[1, 2, 3].map((n) => [String(n), p.seuils.potentiel[n] ?? ""])} />
          </CarteVerre>
        </div>
      </Formulaire>
    </section>
  );
}

function Correspondance({ lignes }: { lignes: [string, string][] }) {
  return (
    <dl className="divide-y divide-bord text-sm">
      {lignes.map(([note, niveau]) => (
        <div key={note} className="flex justify-between gap-3 py-1.5">
          <dt className="text-texte-2">{note}</dt>
          <dd className="font-medium">{niveau}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Délais légaux de l'entretien de parcours professionnel. */
export function Delais({ parametres: p }: Props) {
  const id = useId();
  const b = BORNES_ENTRETIENS;
  const champs = [
    { nom: "initialMois", libelle: "Premier entretien après l'embauche", unite: "mois", valeur: p.delaiInitialMois, legal: "12 mois", bornes: b.initialMois },
    { nom: "periodiqueAns", libelle: "Entretien périodique", unite: "ans", valeur: p.delaiPeriodiqueAns, legal: "4 ans", bornes: b.periodiqueAns },
    { nom: "etatLieuxAns", libelle: "État des lieux récapitulatif", unite: "ans", valeur: p.delaiEtatLieuxAns, legal: "8 ans", bornes: b.etatLieuxAns },
  ];
  return (
    <section aria-labelledby={id}>
      <TitreBloc
        id={id}
        icone={<CalendarCheck size={20} aria-hidden="true" />}
        titre="Entretien de parcours professionnel"
        sousTitre="C. trav., art. L6315-1 (loi n° 2025-989 du 24/10/2025). Ces délais servent à signaler les entretiens dus dans les campagnes."
      />
      <Formulaire action={enregistrerDelais}>
        <CarteVerre data-tour="param-entretiens-parcours" className="scroll-mt-20 grid gap-5 p-5 md:grid-cols-3">
          {champs.map((c) => (
            <div key={c.nom}>
              <label htmlFor={`${id}-${c.nom}`} className="mb-1.5 block text-sm font-medium">{c.libelle}</label>
              <div className="flex items-center gap-2">
                <input
                  id={`${id}-${c.nom}`}
                  name={c.nom}
                  type="number"
                  required
                  step={1}
                  min={c.bornes.min}
                  max={c.bornes.max}
                  defaultValue={c.valeur}
                  aria-describedby={`${id}-${c.nom}-aide`}
                  className={CHAMP}
                />
                <span className="text-sm text-texte-2">{c.unite}</span>
              </div>
              <p id={`${id}-${c.nom}-aide`} className="mt-1 text-xs text-texte-2">Délai légal : {c.legal}</p>
            </div>
          ))}
        </CarteVerre>
      </Formulaire>
    </section>
  );
}
