"use client";

import { useId } from "react";
import { DoorClosed, DoorOpen, UserCog } from "lucide-react";
import { changerStatutOffre, mettreAJourOffre, ouvrirCooptation, retirerCooptation } from "../../donnees/actionsProduction";
import { LIBELLES_STATUT_OFFRE, STATUTS_OFFRE, type StatutOffre } from "../../donnees/types";
import { BOUTON, BOUTON_PRINCIPAL, CHAMP, FormAction } from "./FormAction";

/** Actions d'une offre : ouvrir / retirer de la cooptation (L1-G02, L1-G03), statut Lot 2 (L1-G04), responsables. */
export function ActionsOffre({
  idOffre,
  statut,
  ouverte,
  debut,
  fin,
  idCharge,
  idManager,
  posteManager,
  equipe,
  managers,
  peutAffecter,
}: {
  idOffre: number;
  statut: StatutOffre;
  ouverte: boolean;
  debut: string | null;
  fin: string | null;
  idCharge: number | null;
  idManager: number | null;
  posteManager: boolean;
  equipe: { id: number; nom: string }[];
  managers: { id: number; nom: string; codeService: string }[];
  peutAffecter: boolean;
}) {
  const id = useId();
  return (
    <div className="space-y-5">
      <section aria-labelledby={`${id}-coopt`}>
        <h3 id={`${id}-coopt`} className="mb-2 text-sm font-medium">
          Cooptation
        </h3>
        {statut !== "PUBLIEE" ? (
          <p className="text-sm text-texte-2">Seule une offre publiée peut être ouverte à la cooptation.</p>
        ) : (
          <FormAction action={ouvrirCooptation} className="flex flex-wrap items-end gap-3">
            {(enCours) => (
              <>
                <input type="hidden" name="idOffre" value={idOffre} />
                <div>
                  <label htmlFor={`${id}-debut`} className="mb-1 block text-xs text-texte-2">
                    Début (facultatif)
                  </label>
                  <input id={`${id}-debut`} name="debut" type="date" defaultValue={debut ?? ""} className={CHAMP} />
                </div>
                <div>
                  <label htmlFor={`${id}-fin`} className="mb-1 block text-xs text-texte-2">
                    Fin (facultative)
                  </label>
                  <input id={`${id}-fin`} name="fin" type="date" defaultValue={fin ?? ""} className={CHAMP} />
                </div>
                <button type="submit" disabled={enCours} className={BOUTON_PRINCIPAL}>
                  <DoorOpen size={16} aria-hidden="true" />
                  {ouverte ? "Modifier les dates" : "Ouvrir à la cooptation"}
                </button>
              </>
            )}
          </FormAction>
        )}
        {ouverte && (
          <FormAction
            action={retirerCooptation}
            className="mt-3 flex flex-wrap items-end gap-3"
            confirmer="Retirer cette offre de la cooptation ? Elle disparaîtra immédiatement de l’écran salarié ; les cooptations reçues restent traitables."
          >
            {(enCours) => (
              <>
                <input type="hidden" name="idOffre" value={idOffre} />
                <div className="min-w-56 flex-1">
                  <label htmlFor={`${id}-motif`} className="mb-1 block text-xs text-texte-2">
                    Commentaire (facultatif)
                  </label>
                  <input id={`${id}-motif`} name="commentaire" maxLength={500} className={`${CHAMP} w-full`} />
                </div>
                <button type="submit" disabled={enCours} className={BOUTON}>
                  <DoorClosed size={16} aria-hidden="true" />
                  Retirer de la cooptation
                </button>
              </>
            )}
          </FormAction>
        )}
      </section>

      <section aria-labelledby={`${id}-statut`}>
        <h3 id={`${id}-statut`} className="mb-1 text-sm font-medium">
          Statut de l’offre <span className="font-normal text-texte-2">(onglet Offres du Lot 2)</span>
        </h3>
        <p className="mb-2 text-xs text-texte-2">Suspendre ou clôturer l’offre la retire automatiquement de la cooptation.</p>
        <FormAction action={changerStatutOffre} className="flex flex-wrap items-end gap-3">
          {(enCours) => (
            <>
              <input type="hidden" name="idOffre" value={idOffre} />
              <label htmlFor={`${id}-st`} className="sr-only">
                Nouveau statut
              </label>
              <select id={`${id}-st`} name="statut" defaultValue={statut} className={CHAMP}>
                {STATUTS_OFFRE.map((s) => (
                  <option key={s} value={s}>
                    {LIBELLES_STATUT_OFFRE[s]}
                  </option>
                ))}
              </select>
              <button type="submit" disabled={enCours} className={BOUTON}>
                Appliquer
              </button>
            </>
          )}
        </FormAction>
      </section>

      {peutAffecter && (
        <section aria-labelledby={`${id}-charge`}>
          <h3 id={`${id}-charge`} className="mb-1 text-sm font-medium">
            Responsables et nature du poste
          </h3>
          <p className="mb-2 text-xs text-texte-2">
            Le manager du poste suit les cooptations de l’offre (statut compris). Un poste de manager ouvre droit à la prime majorée.
          </p>
          <FormAction action={mettreAJourOffre} className="flex flex-wrap items-end gap-3">
            {(enCours) => (
              <>
                <input type="hidden" name="idOffre" value={idOffre} />
                <div>
                  <label htmlFor={`${id}-ch`} className="mb-1 block text-xs text-texte-2">
                    Chargé de recrutement (portefeuille)
                  </label>
                  <select id={`${id}-ch`} name="idCharge" defaultValue={idCharge ?? ""} className={CHAMP}>
                    <option value="">Non affectée</option>
                    {equipe.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nom}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`${id}-mg`} className="mb-1 block text-xs text-texte-2">
                    Manager du poste
                  </label>
                  <select id={`${id}-mg`} name="idManager" defaultValue={idManager ?? ""} className={CHAMP}>
                    <option value="">Aucun</option>
                    {managers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nom} ({m.codeService})
                      </option>
                    ))}
                  </select>
                </div>
                <label className="inline-flex min-h-10 items-center gap-2 text-sm">
                  <input type="checkbox" name="posteManager" defaultChecked={posteManager} className="size-4 accent-[#6647c1]" />
                  Poste de manager
                </label>
                <button type="submit" disabled={enCours} className={BOUTON}>
                  <UserCog size={16} aria-hidden="true" />
                  Enregistrer
                </button>
              </>
            )}
          </FormAction>
        </section>
      )}
    </div>
  );
}
