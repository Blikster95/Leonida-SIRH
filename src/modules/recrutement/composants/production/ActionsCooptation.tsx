"use client";

import { useId, useState } from "react";
import { Download, Save, Shuffle } from "lucide-react";
import { lireCvCooptation, traiterCooptation, transformerEnCandidature } from "../../donnees/actionsProduction";
import { estArchivee, LIBELLES_STATUT, STATUTS_COOPTATION, type StatutCooptation } from "../../donnees/types";
import { FormAction } from "./FormAction";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP } from "./styles";

const TEXTE = "w-full rounded-xl border border-bord-champ bg-fond px-3 py-2 text-sm";

/**
 * Traitement d'une cooptation : transformation (L1-G07), puis statut et évaluation confidentielle enregistrés
 * ensemble par un seul bouton. Retenue ou Non retenue clôture le recrutement et envoie le message de décision.
 */
export function ActionsCooptation({
  idCooptation,
  statut,
  idCandidature,
  evaluation,
}: {
  idCooptation: number;
  statut: StatutCooptation;
  idCandidature: number | null;
  evaluation: string | null;
}) {
  const id = useId();
  const [choix, setChoix] = useState<StatutCooptation>(statut);
  const archivee = estArchivee(statut);
  const cloture = choix !== statut && estArchivee(choix);

  return (
    <div className="space-y-6">
      {!idCandidature && !archivee && (
        <FormAction action={transformerEnCandidature} className="flex flex-wrap gap-3">
          {(enCours) => (
            <>
              <input type="hidden" name="idCooptation" value={idCooptation} />
              <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
                <Shuffle size={16} aria-hidden="true" />
                Transformer en candidature
              </button>
            </>
          )}
        </FormAction>
      )}

      <FormAction action={traiterCooptation} className="space-y-5">
        {(enCours) => (
          <>
            <input type="hidden" name="idCooptation" value={idCooptation} />
            <section aria-labelledby={`${id}-statut`} className="space-y-3">
              <div>
                <h3 id={`${id}-statut`} className="mb-1 text-sm font-medium">
                  Statut
                </h3>
                <p className="text-xs text-texte-2">
                  Visible du seul profil recrutement et du manager du poste. Retenue ou Non retenue clôture le recrutement : le salarié à
                  l’origine voit « Recrutement clôturé » et reçoit votre message de décision.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-end">
                <div>
                  <label htmlFor={`${id}-st`} className="mb-1 block text-xs text-texte-2">
                    Statut
                  </label>
                  <select id={`${id}-st`} name="statut" value={choix} onChange={(e) => setChoix(e.target.value as StatutCooptation)} className={CHAMP}>
                    {STATUTS_COOPTATION.map((s) => (
                      <option key={s} value={s}>
                        {LIBELLES_STATUT[s]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`${id}-com`} className="mb-1 block text-xs text-texte-2">
                    Commentaire interne (obligatoire pour un retour en arrière)
                  </label>
                  <input id={`${id}-com`} name="commentaire" maxLength={2000} className={`${CHAMP} w-full`} />
                </div>
              </div>
              {choix === "RETENUE" && choix !== statut && (
                <div>
                  <label htmlFor={`${id}-date`} className="mb-1 block text-xs text-texte-2">
                    Date de prise de poste (facultative, conservée pour la prime)
                  </label>
                  <input id={`${id}-date`} name="datePrisePoste" type="date" className={CHAMP} />
                </div>
              )}
              {choix === "NON_RETENUE" && choix !== statut && (
                <div>
                  <label htmlFor={`${id}-motif`} className="mb-1 block text-xs text-texte-2">
                    Motif (obligatoire, jamais montré au salarié)
                  </label>
                  <textarea id={`${id}-motif`} name="motifRefus" rows={2} maxLength={2000} required className={TEXTE} />
                </div>
              )}
              {cloture && (
                <div>
                  <label htmlFor={`${id}-msg`} className="mb-1 block text-xs text-texte-2">
                    Message au salarié à l’origine : décision finale (obligatoire, envoyé dans « Mes échanges »)
                  </label>
                  <textarea id={`${id}-msg`} name="messageCoopteur" rows={3} maxLength={2000} required className={TEXTE} />
                </div>
              )}
              {cloture && (
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" name="validationHumaine" required className="mt-1 size-4" />
                  <span>J’ai examiné ce dossier et je prends cette décision : elle ne résulte pas d’un traitement automatisé (RGPD, art. 22).</span>
                </label>
              )}
            </section>

            <section aria-labelledby={`${id}-eval`} className="space-y-2">
              <h3 id={`${id}-eval`} className="text-sm font-medium">
                Évaluation
              </h3>
              <p className="text-xs text-texte-2">Confidentielle : visible du seul profil recrutement, jamais du salarié à l’origine.</p>
              <label htmlFor={`${id}-ev`} className="sr-only">
                Évaluation
              </label>
              <textarea id={`${id}-ev`} name="evaluation" rows={3} maxLength={2000} defaultValue={evaluation ?? ""} className={TEXTE} />
            </section>

            <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
              <Save size={16} aria-hidden="true" />
              Enregistrer
            </button>
          </>
        )}
      </FormAction>
    </div>
  );
}

/** Téléchargement du CV (consultation tracée côté serveur). */
export function BoutonCv({ idCooptation }: { idCooptation: number }) {
  const [message, setMessage] = useState("");
  const telecharger = async () => {
    setMessage("");
    const r = await lireCvCooptation(idCooptation);
    if (!r.ok) return setMessage(r.erreur);
    const octets = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([octets], { type: r.type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = r.nom;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <button type="button" onClick={telecharger} className={BOUTON}>
        <Download size={16} aria-hidden="true" />
        Télécharger le CV
      </button>
      {message && (
        <p role="alert" className="text-sm text-erreur">
          {message}
        </p>
      )}
    </>
  );
}
