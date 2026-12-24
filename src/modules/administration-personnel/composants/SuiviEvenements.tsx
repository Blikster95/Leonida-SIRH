"use client";

import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, LoaderCircle, Pencil, RotateCcw, Save, Trash2, Undo2 } from "lucide-react";
import { service } from "@/core/auth/identite";
import { enregistrerEvenements } from "../donnees/actionsEvenements";
import type { PeriodeChoix } from "../donnees/actionsRecherche";
import { EVENEMENTS } from "../donnees/chemins";
import { formaterDateCourte } from "../donnees/formats";
import {
  MESSAGE_CHEVAUCHEMENT,
  appliquer,
  chevauchements,
  erreurDates,
  libelleEvenement,
  type Correction,
  type Evenement,
} from "../donnees/reglesEvenements";

type Salarie = { id_collaborateur: number; nom: string; prenom: string; code_service: string; intitule_poste: string };

/**
 * Écran « Suivi des événements » d'un salarié : absences validées de la GTA (hors télétravail) sur la période
 * choisie. Une ligne sélectionnée se modifie (dates) ou se supprime ; tout part en base au clic sur « Enregistrer »,
 * après le contrôle bloquant de chevauchement.
 */
export function SuiviEvenements({
  salarie,
  periodes,
  periode,
  evenements,
}: {
  salarie: Salarie;
  periodes: PeriodeChoix[];
  periode: PeriodeChoix | null;
  evenements: Evenement[];
}) {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [corrections, setCorrections] = useState<Record<number, Correction>>({});
  const [selection, setSelection] = useState<number | null>(null);
  const [edition, setEdition] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Toutes les absences du salarié comptent pour le chevauchement ; l'écran ne montre que celles de la période.
  const visibles = periode
    ? evenements.filter((e) => e.date_debut <= (periode.date_fin ?? "9999-12-31") && e.date_fin >= periode.date_debut)
    : evenements;
  const choisi = evenements.find((e) => e.id === selection) ?? null;
  const enAttente = Object.keys(corrections).length;

  const corriger = (e: Evenement, c: Correction | null) => {
    setErreur(null);
    setInfo(null);
    setCorrections((tout) => {
      const suite = { ...tout };
      if (c && (c.supprime || c.date_debut !== e.date_debut || c.date_fin !== e.date_fin)) suite[e.id] = c;
      else delete suite[e.id];
      return suite;
    });
  };

  const enregistrer = () => {
    setInfo(null);
    const conflits = chevauchements(evenements.map((e) => appliquer(e, corrections[e.id])));
    if (conflits.length) return setErreur(`${MESSAGE_CHEVAUCHEMENT}\n${conflits.join("\n")}`);
    setErreur(null);
    demarrer(async () => {
      const r = await enregistrerEvenements(salarie.id_collaborateur, Object.values(corrections));
      if (!r.ok) return setErreur(r.erreur);
      setCorrections({});
      setInfo(r.message);
      router.refresh();
    });
  };

  const annuler = () => {
    setCorrections({});
    setErreur(null);
    setInfo(null);
  };

  const lignes = erreur?.split("\n") ?? [];

  return (
    <div data-saisie-en-cours={enAttente > 0 || undefined} className="max-w-6xl space-y-5">
      <div>
        <Link href={EVENEMENTS} className="inline-flex items-center gap-1 text-sm text-texte-2 hover:text-texte">
          <ArrowLeft size={16} aria-hidden="true" /> Changer de salarié
        </Link>
        <h2 className="mt-2 font-titre text-xl font-semibold">Événements</h2>
        <p className="mt-1 text-sm text-texte-2">
          {salarie.intitule_poste} · {service(salarie.code_service).libelle}
        </p>
      </div>

      <div role="toolbar" aria-label="Actions sur les événements" data-tour="adp-evenement-actions" className="flex flex-wrap items-center gap-3 rounded-2xl border border-bord bg-surface p-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-texte-2">Période</span>
          <select
            className="h-9 rounded-lg border border-bord-champ bg-surface px-2 text-sm"
            value={periode ? String(periode.numero) : "toutes"}
            disabled={enAttente > 0}
            title={enAttente > 0 ? "Enregistrez ou annulez vos modifications avant de changer de période" : undefined}
            onChange={(e) => router.push(`${EVENEMENTS}/${salarie.id_collaborateur}?periode=${e.target.value}`)}
          >
            <option value="toutes">Toutes les périodes</option>
            {periodes.map((p) => (
              <option key={p.numero} value={p.numero}>
                N° {p.numero} · {p.type_contrat} du {formaterDateCourte(p.date_debut)}
                {p.date_fin ? ` au ${formaterDateCourte(p.date_fin)}` : ""}
              </option>
            ))}
          </select>
        </label>
        <span aria-hidden="true" className="h-6 w-px bg-bord" />
        <button
          type="button"
          disabled={!choisi || choisi.supprime || enCours}
          title={choisi?.supprime ? "Événement déjà supprimé" : !choisi ? "Sélectionnez d'abord une ligne" : undefined}
          onClick={() => setEdition(true)}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-bord px-3 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <Pencil size={16} aria-hidden="true" /> Modifier
        </button>
        {enCours && <LoaderCircle size={18} aria-label="Enregistrement en cours" className="ml-auto animate-spin text-accent" />}
      </div>

      {erreur && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-erreur/50 bg-erreur/10 p-3 text-sm">
          <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-erreur" />
          <div>
            <p className="font-medium">{lignes[0]}</p>
            {lignes.length > 1 && (
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {lignes.slice(1).map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      {info && !erreur && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm">
          <CheckCircle2 size={16} aria-hidden="true" className="shrink-0 text-emerald-500" /> {info}
        </p>
      )}

      <section aria-labelledby="titre-evenements" data-tour="adp-evenement-liste" className="rounded-2xl border border-bord bg-surface">
        <h2 id="titre-evenements" className="border-b border-bord px-5 py-3 font-titre text-base font-medium">
          Événements d&apos;absence{" "}
          <span className="text-sm font-normal text-texte-2">
            {periode
              ? `· période n° ${periode.numero} (${periode.type_contrat} du ${formaterDateCourte(periode.date_debut)}${periode.date_fin ? ` au ${formaterDateCourte(periode.date_fin)}` : ", sans date de fin"})`
              : "· toutes les périodes"}
          </span>
        </h2>
        {visibles.length === 0 ? (
          <p className="px-5 py-6 text-sm text-texte-2">Aucun événement d&apos;absence enregistré dans la GTA sur cette période.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-bord text-left text-xs text-texte-2">
                  <th scope="col" className="px-5 py-2 font-medium">Libellé de l&apos;absence</th>
                  <th scope="col" className="px-3 py-2 font-medium">Date de début</th>
                  <th scope="col" className="px-3 py-2 font-medium">Date de fin</th>
                  <th scope="col" className="px-3 py-2 text-center font-medium">Modifié</th>
                  <th scope="col" className="px-3 py-2 text-center font-medium">Supprimé</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {visibles.map((e, i) => {
                  const c = corrections[e.id];
                  const vue = appliquer(e, c);
                  const modifie = e.modifie || Boolean(c && !c.supprime);
                  const choisie = e.id === selection;
                  return (
                    <tr
                      key={e.id}
                      tabIndex={0}
                      aria-selected={choisie}
                      onClick={() => setSelection(e.id)}
                      onDoubleClick={() => !e.supprime && setEdition(true)}
                      onKeyDown={(k) => (k.key === "Enter" || k.key === " ") && (k.preventDefault(), setSelection(e.id))}
                      className={`cursor-pointer border-b border-bord last:border-b-0 ${
                        choisie
                          ? "bg-blue-600/35 text-texte outline outline-1 -outline-offset-1 outline-blue-500"
                          : i % 2
                            ? "bg-surface-2/60 hover:bg-blue-600/10"
                            : "hover:bg-blue-600/10"
                      }`}
                    >
                      <td className={`px-5 py-2 font-medium ${vue.supprime ? "text-texte-2 line-through" : ""}`}>
                        {libelleEvenement(e.type)}
                        {c && <span className="ml-2 text-xs font-normal text-amber-500 no-underline">(non enregistré)</span>}
                      </td>
                      <td className={`px-3 py-2 ${vue.supprime ? "text-texte-2 line-through" : ""}`}>
                        {formaterDateCourte(vue.date_debut)}
                        {vue.demi_journee_debut === "APRES_MIDI" && <span className="text-xs text-texte-2"> (après-midi)</span>}
                      </td>
                      <td className={`px-3 py-2 ${vue.supprime ? "text-texte-2 line-through" : ""}`}>
                        {formaterDateCourte(vue.date_fin)}
                        {vue.demi_journee_fin === "MATIN" && <span className="text-xs text-texte-2"> (matin)</span>}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <Case cochee={modifie} libelle="Modifié" />
                      </td>
                      <td className="px-3 py-2 text-center">
                        <Case cochee={vue.supprime} libelle="Supprimé" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-bord px-5 py-4">
          <button
            type="button"
            disabled={enAttente === 0 || enCours}
            onClick={enregistrer}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-5 text-sm font-medium text-slate-900 shadow hover:bg-slate-100 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-texte-2 disabled:shadow-none"
          >
            <Save size={16} aria-hidden="true" /> Enregistrer
          </button>
          <button
            type="button"
            disabled={enAttente === 0 || enCours}
            onClick={annuler}
            className="inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Undo2 size={16} aria-hidden="true" /> Annuler
          </button>
          {enAttente > 0 && (
            <span className="text-sm text-texte-2">
              {enAttente} modification{enAttente > 1 ? "s" : ""} en attente d&apos;enregistrement
            </span>
          )}
        </div>
      </section>

      {edition && choisi && (
        <ModaleModifier
          key={choisi.id}
          evenement={choisi}
          correction={corrections[choisi.id]}
          onFermer={() => setEdition(false)}
          onCorriger={(c) => {
            corriger(choisi, c);
            setEdition(false);
          }}
        />
      )}
    </div>
  );
}

/** Petite case carrée en lecture seule, cochée automatiquement. */
function Case({ cochee, libelle }: { cochee: boolean; libelle: string }) {
  return (
    <span
      role="img"
      aria-label={`${libelle} : ${cochee ? "oui" : "non"}`}
      className={`inline-flex size-4 items-center justify-center rounded-[4px] border align-middle ${
        cochee ? "border-accent bg-accent text-white" : "border-bord-champ bg-surface"
      }`}
    >
      {cochee && <Check size={12} strokeWidth={3} aria-hidden="true" />}
    </span>
  );
}

/** Modale « Modifier » : nouvelles dates (case Modifié) ou suppression (case Supprimé), appliquées à l'enregistrement. */
function ModaleModifier({
  evenement: e,
  correction,
  onFermer,
  onCorriger,
}: {
  evenement: Evenement;
  correction: Correction | undefined;
  onFermer: () => void;
  onCorriger: (c: Correction | null) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  const vue = appliquer(e, correction);
  const [debut, setDebut] = useState(vue.date_debut);
  const [fin, setFin] = useState(vue.date_fin);
  const erreur = erreurDates(debut, fin);
  const champ = "h-10 w-full rounded-xl border border-bord-champ bg-surface px-3 text-sm text-texte";
  const secondaire = "inline-flex h-10 items-center gap-2 rounded-xl border border-bord px-4 text-sm hover:bg-surface-2";

  return (
    <dialog
      ref={ref}
      onCancel={(x) => {
        x.preventDefault();
        onFermer();
      }}
      aria-labelledby="titre-modifier-evenement"
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-bord bg-surface p-0 text-sm leading-6 text-texte shadow-[0_24px_64px_rgb(5_8_22/0.5)] backdrop:bg-[rgb(5_8_22/0.6)] backdrop:backdrop-blur-sm"
    >
      <form
        className="p-6"
        onSubmit={(x) => {
          x.preventDefault();
          if (!erreur) onCorriger({ id: e.id, date_debut: debut, date_fin: fin, supprime: false });
        }}
      >
        <h2 id="titre-modifier-evenement" className="font-titre text-lg font-semibold">
          Modifier · {libelleEvenement(e.type)}
        </h2>
        <p className="mt-1 text-texte-2">
          Dates enregistrées : du {formaterDateCourte(e.date_debut)} au {formaterDateCourte(e.date_fin)}.
        </p>

        {vue.supprime ? (
          <p className="mt-4 rounded-xl border border-bord bg-surface-2 p-3">
            Cet événement sera supprimé à l&apos;enregistrement. Vous pouvez le rétablir tant que vous n&apos;avez pas enregistré.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-texte-2">Date de début</span>
              <input type="date" className={champ} value={debut} onChange={(x) => setDebut(x.target.value)} autoFocus />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-texte-2">Date de fin</span>
              <input type="date" className={champ} value={fin} min={debut || undefined} onChange={(x) => setFin(x.target.value)} />
            </label>
            {erreur && (
              <p role="alert" className="flex items-start gap-1.5 text-xs text-erreur sm:col-span-2">
                <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" /> {erreur}
              </p>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-between gap-3">
          {vue.supprime ? (
            <button type="button" className={secondaire} onClick={() => onCorriger(null)}>
              <RotateCcw size={16} aria-hidden="true" /> Rétablir l&apos;événement
            </button>
          ) : (
            <button
              type="button"
              className={`${secondaire} hover:text-erreur`}
              onClick={() => onCorriger({ id: e.id, date_debut: e.date_debut, date_fin: e.date_fin, supprime: true })}
            >
              <Trash2 size={16} aria-hidden="true" /> Supprimer l&apos;événement
            </button>
          )}
          <div className="flex gap-3">
            <button type="button" className={secondaire} onClick={onFermer}>
              Fermer
            </button>
            {!vue.supprime && (
              <button
                type="submit"
                disabled={Boolean(erreur)}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-5 text-sm font-medium text-slate-900 shadow hover:bg-slate-100 disabled:opacity-50"
              >
                <Check size={16} aria-hidden="true" /> Appliquer les dates
              </button>
            )}
          </div>
        </div>
      </form>
    </dialog>
  );
}
