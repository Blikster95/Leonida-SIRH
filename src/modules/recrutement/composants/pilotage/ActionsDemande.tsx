"use client";

import { useId, useState } from "react";
import { CheckCircle2, FileQuestion, Hand, Radar, Send, Trash2, UserCog, XCircle } from "lucide-react";
import { affecterDemande, deciderDemande, lancerAnalyseCompatibilite, prendreEnCharge, supprimerBrouillon } from "../../donnees/actionsDemandes";
import type { StatutDemande } from "../../donnees/typesPilotage";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP, FormAction } from "../production/FormAction";

/**
 * Traitement RH d'une demande (L2-D03) : prise en charge, complément, validation, refus motivé, proposition
 * au responsable RH (circuit paramétré), affectation, analyse de compatibilité interne (Lot 3).
 * Les boutons non autorisés ne sont pas proposés ; le serveur revérifie tout.
 */
export function ActionsDemande({
  id,
  statut,
  propre,
  idCharge,
  equipe,
  peutAffecterTous,
  idUtilisateur,
  circuitResponsable,
  estResponsable,
  analyseOuverte,
}: {
  id: number;
  statut: StatutDemande;
  /** Demande de l'utilisateur connecté : il ne peut pas en décider. */
  propre: boolean;
  idCharge: number | null;
  equipe: { id: number; nom: string }[];
  peutAffecterTous: boolean;
  idUtilisateur: number;
  circuitResponsable: boolean;
  estResponsable: boolean;
  analyseOuverte: boolean;
}) {
  const uid = useId();
  const [decision, setDecision] = useState<"VALIDER" | "REFUSER" | "COMPLEMENT" | "PROPOSER">("COMPLEMENT");
  const aTraiter = statut === "SOUMISE" || statut === "EN_ATTENTE_VALIDATION" || statut === "ANALYSE_RH";
  const peutValider = !circuitResponsable || estResponsable;
  const choix = [
    ...(peutValider ? [{ v: "VALIDER" as const, l: "Valider", i: CheckCircle2 }] : []),
    ...(!peutValider && statut !== "EN_ATTENTE_VALIDATION" ? [{ v: "PROPOSER" as const, l: "Proposer à la validation", i: Send }] : []),
    { v: "COMPLEMENT" as const, l: "Demander un complément", i: FileQuestion },
    { v: "REFUSER" as const, l: "Refuser", i: XCircle },
  ];
  const commentaireRequis = decision === "REFUSER" || decision === "COMPLEMENT";

  return (
    <div className="space-y-5">
      {statut === "SOUMISE" && (
        <FormAction action={prendreEnCharge}>
          {(enCours) => (
            <>
              <input type="hidden" name="id" value={id} />
              <button type="submit" disabled={enCours} className={BOUTON}>
                <Hand size={16} aria-hidden="true" />
                Prendre en charge (analyse RH)
              </button>
            </>
          )}
        </FormAction>
      )}

      {aTraiter &&
        (propre ? (
          <p className="text-sm text-texte-2">Vous êtes l’auteur de cette demande : un autre membre de l’équipe recrutement doit la traiter.</p>
        ) : (
          <FormAction action={deciderDemande} className="space-y-3" confirmer={decision === "REFUSER" ? "Refuser cette demande ? Le manager verra votre motif." : undefined}>
            {(enCours) => (
              <>
                <input type="hidden" name="id" value={id} />
                <fieldset>
                  <legend className="mb-2 text-sm font-medium">Décision</legend>
                  <div className="flex flex-wrap gap-2">
                    {choix.map((c) => (
                      <label
                        key={c.v}
                        className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${decision === c.v ? "border-accent bg-surface-2" : "border-bord-champ"}`}
                      >
                        <input type="radio" name="decision" value={c.v} checked={decision === c.v} onChange={() => setDecision(c.v)} className="sr-only" />
                        <c.i size={16} aria-hidden="true" />
                        {c.l}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label htmlFor={`${uid}-commentaire`} className="mb-1 block text-sm">
                    {decision === "REFUSER" ? "Motif du refus (visible du manager)" : decision === "COMPLEMENT" ? "Complément attendu (visible du manager)" : "Commentaire (facultatif)"}
                    {commentaireRequis && <span aria-hidden="true" className="text-erreur"> *</span>}
                  </label>
                  <textarea id={`${uid}-commentaire`} name="commentaire" rows={3} maxLength={2000} required={commentaireRequis} className={`${CHAMP} h-auto w-full py-2`} />
                </div>
                <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
                  Enregistrer la décision
                </button>
              </>
            )}
          </FormAction>
        ))}

      {statut !== "REFUSEE" && (
        <FormAction action={affecterDemande} className="flex flex-wrap items-end gap-3">
          {(enCours) => (
            <>
              <input type="hidden" name="id" value={id} />
              <div>
                <label htmlFor={`${uid}-charge`} className="mb-1 block text-xs text-texte-2">
                  Chargé de recrutement
                </label>
                <select id={`${uid}-charge`} name="idCharge" defaultValue={idCharge ?? ""} className={CHAMP}>
                  <option value="">Choisir…</option>
                  {equipe
                    .filter((m) => peutAffecterTous || m.id === idUtilisateur)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nom}
                      </option>
                    ))}
                </select>
              </div>
              <button type="submit" disabled={enCours} className={BOUTON}>
                <UserCog size={16} aria-hidden="true" />
                Affecter
              </button>
            </>
          )}
        </FormAction>
      )}

      {(statut === "VALIDEE" || statut === "ANALYSE_RH") && (
        <FormAction action={lancerAnalyseCompatibilite}>
          {(enCours) => (
            <>
              <input type="hidden" name="id" value={id} />
              <button type="submit" disabled={enCours || analyseOuverte} className={BOUTON}>
                <Radar size={16} aria-hidden="true" />
                {analyseOuverte ? "Analyse de compatibilité en cours" : "Lancer l’analyse de compatibilité interne"}
              </button>
              <p className="mt-1 text-xs text-texte-2">Recherche de profils internes compatibles (Lot 3) avant de publier l’offre.</p>
            </>
          )}
        </FormAction>
      )}
    </div>
  );
}

/** Suppression d'un brouillon par son auteur (L2-B03). */
export function SupprimerBrouillon({ id }: { id: number }) {
  return (
    <FormAction action={supprimerBrouillon} confirmer="Supprimer définitivement ce brouillon ?">
      {(enCours) => (
        <>
          <input type="hidden" name="id" value={id} />
          <button type="submit" disabled={enCours} className={`${BOUTON} text-erreur`}>
            <Trash2 size={16} aria-hidden="true" />
            Supprimer le brouillon
          </button>
        </>
      )}
    </FormAction>
  );
}
