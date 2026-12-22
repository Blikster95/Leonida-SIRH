"use client";

import { Ban, Check, PackageCheck, Sparkles, Trash2, Undo2, Upload, X } from "lucide-react";
import { ajouterSupports, deciderProposition, enregistrerTemps, livrerContenu, retirerProposition, supprimerSupport } from "../donnees/actionsPropositions";
import { EXTENSIONS_FICHIER, type FormatFichier } from "../donnees/types";
import { ErreurChamp, FormAction } from "./FormAction";
import { BOUTON, BOUTON_DANGER, BOUTON_PRINCIPAL, CHAMP, LIBELLE, ZONE } from "./styles";

/**
 * Décisions du valideur : à la validation (manager ou RH) valider, demander un complément ou refuser ; au contrôle
 * du contenu (RH) demander une correction ou publier. Commentaire obligatoire sauf pour valider ou publier (RG-05).
 */
export function Decisions({ id, etape }: { id: number; etape: "validation" | "controle" }) {
  return (
    <FormAction action={deciderProposition} className="space-y-2">
      {(enCours) => (
        <>
          <input type="hidden" name="id" value={id} />
          <label htmlFor={`decision-${id}`} className={LIBELLE}>
            Commentaire <span className="font-normal text-texte-2">(obligatoire pour un refus, un complément ou une correction)</span>
          </label>
          <textarea id={`decision-${id}`} name="commentaire" rows={3} maxLength={2000} className={ZONE} />
          <div className="flex flex-wrap gap-2">
            {etape === "validation" ? (
              <>
                <button type="submit" name="decision" value="valider" disabled={enCours} className={BOUTON_PRINCIPAL}>
                  <Check size={16} aria-hidden="true" />
                  Valider
                </button>
                <button type="submit" name="decision" value="completer" disabled={enCours} className={BOUTON}>
                  <Undo2 size={16} aria-hidden="true" />
                  Demander un complément
                </button>
                <button type="submit" name="decision" value="refuser" disabled={enCours} className={BOUTON_DANGER}>
                  <X size={16} aria-hidden="true" />
                  Refuser
                </button>
              </>
            ) : (
              <>
                <button type="submit" name="decision" value="publier" disabled={enCours} className={BOUTON_PRINCIPAL}>
                  <Sparkles size={16} aria-hidden="true" />
                  Publier au catalogue
                </button>
                <button type="submit" name="decision" value="corriger" disabled={enCours} className={BOUTON}>
                  <Undo2 size={16} aria-hidden="true" />
                  Demander une correction
                </button>
              </>
            )}
          </div>
        </>
      )}
    </FormAction>
  );
}

export function Retirer({ id }: { id: number }) {
  return (
    <FormAction action={retirerProposition} confirmer="Retirer définitivement cette proposition ?">
      {(enCours) => (
        <>
          <input type="hidden" name="id" value={id} />
          <button type="submit" disabled={enCours} className={BOUTON_DANGER}>
            <Ban size={16} aria-hidden="true" />
            Retirer la proposition
          </button>
        </>
      )}
    </FormAction>
  );
}

/** Réalisation (F1-28) : dépôt des supports, temps consommé, livraison. */
export function Realisation({ id, formats, tailleMaxKo, temps, nbSupports, dateCible }: { id: number; formats: FormatFichier[]; tailleMaxKo: number; temps: number | null; nbSupports: number; dateCible: string | null }) {
  return (
    <div className="space-y-4">
      <FormAction action={ajouterSupports} className="space-y-2">
        {(enCours) => (
          <>
            <input type="hidden" name="id" value={id} />
            <label htmlFor={`supports-${id}`} className={LIBELLE}>
              Déposer des supports
            </label>
            <input id={`supports-${id}`} name="supports" type="file" multiple accept={formats.map((f) => EXTENSIONS_FICHIER[f]).join(",")} aria-describedby={`supports-aide-${id}`} className="block w-full text-sm" />
            <p id={`supports-aide-${id}`} className="text-xs text-texte-2">
              {formats.join(", ")} · {tailleMaxKo} Ko au total par envoi. Vidéo : déposez un document contenant le lien de la vidéo.
            </p>
            <button type="submit" disabled={enCours} className={BOUTON}>
              <Upload size={16} aria-hidden="true" />
              {enCours ? "Envoi…" : "Ajouter"}
            </button>
          </>
        )}
      </FormAction>
      <FormAction action={enregistrerTemps} className="flex flex-wrap items-end gap-2">
        {(enCours, e) => (
          <>
            <input type="hidden" name="id" value={id} />
            <div>
              <label htmlFor={`temps-${id}`} className={LIBELLE}>
                Temps de création consommé (heures)
                <ErreurChamp id={`err-temps-${id}`} message={e.temps} />
              </label>
              <input id={`temps-${id}`} name="temps" inputMode="decimal" defaultValue={temps?.toString().replace(".", ",") ?? "0"} className={`${CHAMP} max-w-40`} aria-invalid={!!e.temps} />
            </div>
            <div>
              <label htmlFor={`cible-${id}`} className={LIBELLE}>
                Date cible de livraison
                <ErreurChamp id={`err-cible-${id}`} message={e.dateCible} />
              </label>
              <input id={`cible-${id}`} name="dateCible" type="date" defaultValue={dateCible ?? ""} className={`${CHAMP} max-w-48`} aria-invalid={!!e.dateCible} />
            </div>
            <button type="submit" disabled={enCours} className={BOUTON}>
              Enregistrer le suivi
            </button>
          </>
        )}
      </FormAction>
      <FormAction action={livrerContenu} confirmer="Livrer le contenu pour contrôle par l’équipe formation ?">
        {(enCours) => (
          <>
            <input type="hidden" name="id" value={id} />
            <button type="submit" disabled={enCours || nbSupports === 0} className={BOUTON_PRINCIPAL}>
              <PackageCheck size={16} aria-hidden="true" />
              Livrer le contenu
            </button>
            {nbSupports === 0 && <p className="mt-1 text-xs text-texte-2">Déposez au moins un support pour livrer.</p>}
          </>
        )}
      </FormAction>
    </div>
  );
}

export function SupprimerSupport({ id, nom }: { id: number; nom: string }) {
  return (
    <FormAction action={supprimerSupport} confirmer={`Supprimer « ${nom} » ?`}>
      {(enCours) => (
        <>
          <input type="hidden" name="support" value={id} />
          <button type="submit" disabled={enCours} className="inline-flex min-h-8 items-center rounded-lg px-2 text-erreur hover:bg-erreur/10" aria-label={`Supprimer ${nom}`}>
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </>
      )}
    </FormAction>
  );
}
