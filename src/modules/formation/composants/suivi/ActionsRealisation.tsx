"use client";

import { CalendarPlus, CheckCircle2, Paperclip, Trash2 } from "lucide-react";
import { ajouterJustificatif, changerEtatRealisation, planifierRealisations, supprimerJustificatif } from "../../donnees/actionsSuivi";
import { LIBELLES_STATUT_REALISATION, NATURES_JUSTIFICATIF, PRESENCES, type StatutRealisation } from "../../donnees/typesSuivi";
import { ErreurChamp, FormAction } from "../FormAction";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP, LIBELLE } from "../styles";

const TRANSITIONS: Record<StatutRealisation, StatutRealisation[]> = {
  A_PLANIFIER: ["ANNULE", "REPORTE"],
  PLANIFIE: ["EN_COURS", "TERMINE", "ANNULE", "REPORTE"],
  EN_COURS: ["TERMINE", "ANNULE", "REPORTE"],
  REPORTE: ["ANNULE"],
  TERMINE: [],
  ANNULE: [],
};

/** Formulaire de regroupement : les cases cochées du tableau (attribut `form`) sont planifiées sur une session ou des dates. */
export function FormulairePlanification({ sessions, charges, moi }: { sessions: { formation: string; options: { id: number; libelle: string }[] }[]; charges: { id: number; nom: string }[]; moi: number }) {
  return (
    <FormAction action={planifierRealisations} id="form-planif" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {(enCours, e) => (
        <>
          <p className="text-sm text-texte-2 sm:col-span-2 lg:col-span-5">
            Cochez les lignes « À planifier » ou « Reporté » dans le tableau, puis choisissez une session (même formation) ou des dates libres.
            <ErreurChamp id="err-selection" message={e.realisations} />
          </p>
          <label className="block lg:col-span-2">
            <span className={LIBELLE}>Session</span>
            <select name="session" className={CHAMP}>
              <option value="">— Dates libres —</option>
              {sessions.map((g) => (
                <optgroup key={g.formation} label={g.formation}>
                  {g.options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.libelle}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={LIBELLE}>
              Début
              <ErreurChamp id="err-debut" message={e.debut} />
            </span>
            <input type="date" name="debut" className={CHAMP} aria-invalid={!!e.debut} />
          </label>
          <label className="block">
            <span className={LIBELLE}>
              Fin prévue
              <ErreurChamp id="err-fin" message={e.fin} />
            </span>
            <input type="date" name="fin" className={CHAMP} aria-invalid={!!e.fin} />
          </label>
          <label className="block">
            <span className={LIBELLE}>
              Coût / participant (€)
              <ErreurChamp id="err-cout-planif" message={e.cout} />
            </span>
            <input name="cout" inputMode="decimal" placeholder="Inchangé si vide" className={CHAMP} />
          </label>
          <label className="block lg:col-span-2">
            <span className={LIBELLE}>
              Chargé(e) de formation (suivi et clôture)
              <ErreurChamp id="err-charge" message={e.charge} />
            </span>
            <select name="charge" defaultValue={String(moi)} className={CHAMP} aria-invalid={!!e.charge}>
              {charges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                  {c.id === moi ? " (moi)" : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2 lg:col-span-5">
            <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
              <CalendarPlus size={16} aria-hidden="true" />
              Planifier la sélection
            </button>
          </div>
        </>
      )}
    </FormAction>
  );
}

/** Changement d'état d'une ligne (équipe formation) : motif obligatoire pour Annulé / Reporté. */
export function ChangerEtat({ id, statut, voirCouts }: { id: number; statut: StatutRealisation; voirCouts: boolean }) {
  const possibles = TRANSITIONS[statut];
  if (!possibles.length) return null;
  return (
    <details>
      <summary className="inline-flex min-h-9 cursor-pointer items-center text-sm underline-offset-2 hover:underline">Mettre à jour</summary>
      <FormAction action={changerEtatRealisation} className="mt-2 w-72 space-y-2 rounded-xl border border-bord bg-fond p-3">
        {(enCours, e) => (
          <>
            <input type="hidden" name="realisation" value={id} />
            <label className="block">
              <span className={LIBELLE}>Nouvel état</span>
              <select name="etat" className={CHAMP}>
                {possibles.map((s) => (
                  <option key={s} value={s}>
                    {LIBELLES_STATUT_REALISATION[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={LIBELLE}>
                Motif (Annulé / Reporté)
                <ErreurChamp id={`err-motif-${id}`} message={e.motif} />
              </span>
              <input name="motif" maxLength={500} className={CHAMP} aria-invalid={!!e.motif} />
            </label>
            <label className="block">
              <span className={LIBELLE}>Présence (Terminé)</span>
              <select name="presence" className={CHAMP}>
                <option value="">—</option>
                {Object.entries(PRESENCES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            {voirCouts && (
              <label className="block">
                <span className={LIBELLE}>
                  Coût réel (€)
                  <ErreurChamp id={`err-cr-${id}`} message={e.coutReel} />
                </span>
                <input name="coutReel" inputMode="decimal" className={CHAMP} />
              </label>
            )}
            <label className="block">
              <span className={LIBELLE}>Résultat / évaluation</span>
              <input name="resultat" maxLength={500} className={CHAMP} />
            </label>
            <label className="block">
              <span className={LIBELLE}>Certification obtenue</span>
              <select name="certification" className={CHAMP}>
                <option value="">Non concerné</option>
                <option value="1">Oui</option>
                <option value="0">Non</option>
              </select>
            </label>
            <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
              Enregistrer
            </button>
          </>
        )}
      </FormAction>
    </details>
  );
}

/** Le salarié clôt lui-même un module e-learning interne (transition automatique F2-14). */
export function TerminerModule({ id }: { id: number }) {
  return (
    <FormAction action={changerEtatRealisation}>
      {(enCours) => (
        <>
          <input type="hidden" name="realisation" value={id} />
          <input type="hidden" name="etat" value="TERMINE" />
          <input type="hidden" name="presence" value="PRESENT" />
          <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
            <CheckCircle2 size={16} aria-hidden="true" />
            J’ai terminé ce module
          </button>
        </>
      )}
    </FormAction>
  );
}

/** Dépôt d'un justificatif (attestation, émargement, certificat) par l'équipe formation (BS-25, BS-26). */
export function AjouterJustificatif({ id }: { id: number }) {
  return (
    <details>
      <summary className="inline-flex min-h-9 cursor-pointer items-center gap-1 text-sm underline-offset-2 hover:underline">
        <Paperclip size={14} aria-hidden="true" />
        Joindre un justificatif
      </summary>
      <FormAction action={ajouterJustificatif} className="mt-2 w-72 space-y-2 rounded-xl border border-bord bg-fond p-3">
        {(enCours, e) => (
          <>
            <input type="hidden" name="realisation" value={id} />
            <label className="block">
              <span className={LIBELLE}>Nature</span>
              <select name="nature" className={CHAMP}>
                {Object.entries(NATURES_JUSTIFICATIF).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={LIBELLE}>
                Fichier (PDF, image, Office)
                <ErreurChamp id={`err-just-${id}`} message={e.supports} />
              </span>
              <input name="supports" type="file" accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx,.pptx" className="block w-full text-sm" aria-invalid={!!e.supports} />
            </label>
            <button type="submit" disabled={enCours} className={BOUTON}>
              <Paperclip size={16} aria-hidden="true" />
              {enCours ? "Envoi…" : "Joindre"}
            </button>
          </>
        )}
      </FormAction>
    </details>
  );
}

export function SupprimerJustificatif({ id, nom }: { id: number; nom: string }) {
  return (
    <FormAction action={supprimerJustificatif} confirmer={`Retirer le justificatif « ${nom} » ?`}>
      {(enCours) => (
        <>
          <input type="hidden" name="justificatif" value={id} />
          <button type="submit" disabled={enCours} className="inline-flex min-h-8 items-center rounded-lg px-2 text-erreur hover:bg-erreur/10" aria-label={`Retirer ${nom}`}>
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </>
      )}
    </FormAction>
  );
}
