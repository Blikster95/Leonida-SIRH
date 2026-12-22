"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { History, RotateCcw, X } from "lucide-react";
import { chargerHistoriqueNote, enregistrerNote, revenirNote } from "../../donnees/actionsCompetences";
import { echelle, palier, type Seuils } from "../../donnees/types";
import { LIBELLES_SOURCE_OFFICIELLE, SOURCES_NOTE, type PointHistorique } from "../../donnees/typesSuivi";
import { ErreurChamp, FormAction } from "../FormAction";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP, LIBELLE, ZONE } from "../styles";
import { CourbeNote } from "./CourbeNote";

export type CibleNote = { idCollaborateur: number | null; salarie: string | null; competence: string | null; note: number | null; enAttente: number | null; autoEvaluation: number | null };

/**
 * Tiroir latéral d'édition rapide d'une note (F3-12) : curseur 1-10 synchronisé avec une saisie clavier, palier affiché
 * en clair, source et motif obligatoires, historique avec retour arrière (RH). Fermeture par Échap ou bouton.
 */
export function TiroirNote({
  cible,
  fermer,
  rh,
  personnes,
  competences,
  seuils,
}: {
  cible: CibleNote;
  fermer: () => void;
  rh: boolean;
  personnes: { id: number; nom: string }[];
  competences: string[];
  seuils: Seuils;
}) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const [valeur, setValeur] = useState(cible.note ?? 5);
  const [historique, setHistorique] = useState<(PointHistorique & { id: number })[] | null>(null);
  const [chargement, demarrer] = useTransition();

  useEffect(() => {
    const d = dialogue.current;
    if (d && !d.open) d.showModal();
  }, []);
  useEffect(() => {
    if (!cible.idCollaborateur || !cible.competence) return;
    const id = cible.idCollaborateur;
    const comp = cible.competence;
    demarrer(async () => {
      const r = await chargerHistoriqueNote(id, comp);
      setHistorique(r.ok ? r.points : []);
    });
  }, [cible.idCollaborateur, cible.competence]);

  return (
    <dialog
      ref={dialogue}
      onClose={fermer}
      aria-labelledby="titre-tiroir"
      className="fixed inset-y-0 right-0 left-auto m-0 h-full max-h-none w-full max-w-md overflow-y-auto border-l border-bord bg-surface p-5 text-texte backdrop:bg-black/50"
    >
      <div className="mb-4 flex items-start justify-between gap-2">
        <h2 id="titre-tiroir" className="font-titre text-lg font-semibold">
          {cible.salarie ? `${cible.salarie} – ${cible.competence}` : "Ajouter une note"}
        </h2>
        <button type="button" onClick={() => dialogue.current?.close()} className={BOUTON} aria-label="Fermer le panneau">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {cible.enAttente !== null && (
        <p className="mb-3 text-sm text-alerte">
          Une proposition à {cible.enAttente}/10 est en attente de validation{rh ? " : votre modification la remplacera." : "."}
        </p>
      )}
      {cible.autoEvaluation !== null && (
        <p className="mb-3 text-sm text-texte-2">Auto-évaluation du salarié : {cible.autoEvaluation}/10 (information non officielle, à discuter en entretien).</p>
      )}
      <FormAction action={enregistrerNote} className="space-y-4">
        {(enCours, e) => (
          <>
            {cible.idCollaborateur ? (
              <input type="hidden" name="collaborateur" value={cible.idCollaborateur} />
            ) : (
              <label className="block">
                <span className={LIBELLE}>
                  Salarié <span aria-hidden="true">*</span>
                  <ErreurChamp id="err-collab" message={e.collaborateur} />
                </span>
                <select name="collaborateur" className={CHAMP} required>
                  <option value="">—</option>
                  {personnes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nom}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {cible.competence ? (
              <input type="hidden" name="competence" value={cible.competence} />
            ) : (
              <label className="block">
                <span className={LIBELLE}>
                  Compétence <span aria-hidden="true">*</span>
                  <ErreurChamp id="err-comp" message={e.competence} />
                </span>
                <select name="competence" className={CHAMP} required>
                  <option value="">—</option>
                  {competences.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            )}
            <fieldset>
              <legend className={LIBELLE}>
                Note : <span className="tabular-nums">{valeur}/10</span> · {palier(valeur, seuils)}
                {cible.note !== null && <span className="font-normal text-texte-2"> (en vigueur : {cible.note})</span>}
                <ErreurChamp id="err-note" message={e.note} />
              </legend>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={valeur}
                  onChange={(ev) => setValeur(Number(ev.target.value))}
                  aria-label="Curseur de note"
                  aria-valuetext={`${valeur} sur 10, ${palier(valeur, seuils)}`}
                  className="w-full accent-(--accent)"
                />
                <label>
                  <span className="sr-only">Note saisie au clavier (1 à 10)</span>
                  <input
                    name="note"
                    type="number"
                    min={1}
                    max={10}
                    step={1}
                    value={valeur}
                    onChange={(ev) => setValeur(Math.max(1, Math.min(10, Math.round(Number(ev.target.value) || 1))))}
                    className={`${CHAMP} w-20 tabular-nums`}
                  />
                </label>
              </div>
              <p className="mt-1 text-xs text-texte-2">{echelle(seuils)}</p>
            </fieldset>
            <label className="block">
              <span className={LIBELLE}>
                Source <span aria-hidden="true">*</span>
                <ErreurChamp id="err-source" message={e.source} />
              </span>
              <select name="source" defaultValue={cible.note === null ? "AJOUT" : "CORRECTION"} className={CHAMP}>
                {Object.entries(SOURCES_NOTE).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={LIBELLE}>
                Motif <span aria-hidden="true">*</span>
                <ErreurChamp id="err-motif-note" message={e.motif} />
              </span>
              <input name="motif" maxLength={500} className={CHAMP} aria-invalid={!!e.motif} />
            </label>
            <label className="block">
              <span className={LIBELLE}>Commentaire</span>
              <textarea name="commentaire" rows={2} maxLength={1000} className={ZONE} />
            </label>
            <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
              {rh ? "Appliquer la note" : "Proposer (validation RH)"}
            </button>
          </>
        )}
      </FormAction>
      {cible.idCollaborateur && cible.competence && (
        <section className="mt-6" aria-labelledby="titre-histo-note">
          <h3 id="titre-histo-note" className="mb-2 flex items-center gap-2 font-medium">
            <History size={16} aria-hidden="true" />
            Historique de la note
          </h3>
          {chargement || historique === null ? (
            <p className="text-sm text-texte-2" role="status">
              Chargement…
            </p>
          ) : historique.length === 0 ? (
            <p className="text-sm text-texte-2">Aucun historique.</p>
          ) : (
            <>
            <CourbeNote points={historique} titre={`Évolution de la note : ${cible.competence}`} />
            <ol className="space-y-2">
              {historique.map((h, i) => (
                <li key={h.id} className="border-l-2 border-bord pl-3 text-sm">
                  <p>
                    <span className="font-medium tabular-nums">
                      {h.ancienne ?? "—"} → {h.nouvelle ?? "—"}
                    </span>
                    <span className="text-texte-2">
                      {" "}
                      · {new Date(h.date).toLocaleDateString("fr-FR")} · {LIBELLES_SOURCE_OFFICIELLE[h.source] ?? h.source}
                    </span>
                  </p>
                  {(h.motif || h.auteur) && (
                    <p className="text-texte-2">
                      {h.motif}
                      {h.auteur ? ` (${h.auteur}${h.valideurs ? `, validé par ${h.valideurs}` : ""})` : ""}
                    </p>
                  )}
                  {rh && i > 0 && h.nouvelle !== null && h.nouvelle !== cible.note && (
                    <FormAction action={revenirNote} className="mt-1 flex flex-wrap items-end gap-2">
                      {(enCours, e) => (
                        <>
                          <input type="hidden" name="historique" value={h.id} />
                          <label className="text-xs">
                            <span className="sr-only">Motif du retour à {h.nouvelle}</span>
                            <input name="motif" placeholder="Motif du retour" className={`${CHAMP} min-h-9 w-44`} aria-invalid={!!e.motif} />
                          </label>
                          <button type="submit" disabled={enCours} className={`${BOUTON} min-h-9 text-xs`}>
                            <RotateCcw size={14} aria-hidden="true" />
                            Revenir à {h.nouvelle}
                          </button>
                        </>
                      )}
                    </FormAction>
                  )}
                </li>
              ))}
            </ol>
            </>
          )}
        </section>
      )}
    </dialog>
  );
}
