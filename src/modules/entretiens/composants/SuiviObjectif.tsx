"use client";

import { useId, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { Plus } from "lucide-react";
import { ajouterPointSuivi } from "../donnees/actionsDossier";
import { COMMENTAIRE_MAX, STATUTS_OBJECTIF, type EtatAction, type ObjectifSuivi, type StatutObjectif } from "../donnees/types";
import { BadgeObjectif, BOUTON_PRINCIPAL, BOUTON_SECONDAIRE, CHAMP, Retour } from "./commun";
import { ZONE } from "./Section";

/** Suivi d'un objectif d'un entretien signé : points d'avancement du plus ancien au plus récent, puis ajout d'un point. */
export function SuiviObjectif({ dossier, objectif: o }: { dossier: number; objectif: ObjectifSuivi }) {
  const id = useId();
  const [ouvert, setOuvert] = useState(false);
  const [statut, setStatut] = useState<StatutObjectif>(o.statut);
  const [commentaire, setCommentaire] = useState("");
  const [etat, setEtat] = useState<EtatAction>(null);
  const [enCours, demarrer] = useTransition();
  const inchange = statut === o.statut && !commentaire.trim();

  const envoyer = () =>
    demarrer(async () => {
      try {
        const r = await ajouterPointSuivi(dossier, o.id, statut, commentaire);
        setEtat(r);
        if (!r?.ok) return;
        setCommentaire("");
        setOuvert(false);
      } catch (e) {
        unstable_rethrow(e);
        setEtat({ ok: false, erreur: "L'enregistrement a échoué. Votre saisie est conservée à l'écran : réessayez." });
      }
    });

  return (
    <div className="mt-3 w-full space-y-3 border-t border-bord pt-3">
      {o.suivi.length === 0 ? (
        <p className="text-sm text-texte-2">Aucun point d&apos;avancement pour l&apos;instant.</p>
      ) : (
        <ol aria-label={`Suivi : ${o.intitule}`} className="space-y-3 border-l-2 border-bord pl-4">
          {o.suivi.map((p) => (
            <li key={p.id} className="text-sm">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <BadgeObjectif statut={p.statut} />
                <span className="text-xs text-texte-2">
                  {p.le} · {p.auteur ?? "Auteur supprimé"}
                </span>
              </p>
              {p.commentaire && <p className="mt-1 break-words whitespace-pre-wrap">{p.commentaire}</p>}
            </li>
          ))}
        </ol>
      )}

      {ouvert ? (
        <fieldset disabled={enCours} className="min-w-0 space-y-3">
          <legend className="sr-only">Nouveau point d&apos;avancement : {o.intitule}</legend>
          <div className="grid gap-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
            <div>
              <label htmlFor={`${id}-s`} className="mb-1 block text-xs font-medium text-texte-2">Statut</label>
              <select id={`${id}-s`} autoFocus value={statut} onChange={(e) => setStatut(e.target.value as StatutObjectif)} className={CHAMP}>
                {Object.entries(STATUTS_OBJECTIF).map(([code, libelle]) => (
                  <option key={code} value={code}>{libelle}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-c`} className="mb-1 block text-xs font-medium text-texte-2">Commentaire</label>
              <textarea
                id={`${id}-c`}
                rows={2}
                maxLength={COMMENTAIRE_MAX}
                value={commentaire}
                onChange={(e) => setCommentaire(e.target.value)}
                className={ZONE}
              />
            </div>
          </div>
          <Retour etat={etat} />
          <div className="flex flex-wrap items-center justify-end gap-2">
            {inchange && <p className="mr-auto text-xs text-texte-2">Changez le statut ou ajoutez un commentaire.</p>}
            <button type="button" onClick={() => setOuvert(false)} className={BOUTON_SECONDAIRE}>Annuler</button>
            <button type="button" disabled={inchange} onClick={envoyer} className={BOUTON_PRINCIPAL}>
              {enCours ? "Enregistrement…" : "Enregistrer le point"}
            </button>
          </div>
        </fieldset>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setStatut(o.statut);
              setEtat(null);
              setOuvert(true);
            }}
            aria-label={`Ajouter un point d'avancement : ${o.intitule}`}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-bord-champ px-3 text-sm hover:bg-surface-2"
          >
            <Plus size={16} aria-hidden="true" />
            Ajouter un point d&apos;avancement
          </button>
          <Retour etat={etat} />
        </div>
      )}
    </div>
  );
}
