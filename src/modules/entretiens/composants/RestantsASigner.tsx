"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { nomPropre } from "@/core/auth/identite";
import { ORDRE_STATUTS, pluriel, STATUTS_DOSSIER, type ChoixEvaluateur, type DossierSuivi, type MotifParcours, type StatutDossier } from "../donnees/types";
import { AssignerEvaluateur } from "./AssignerEvaluateur";
import { BoutonRelancer } from "./BoutonRelancer";
import { CARTE, LienSalarie, PointStatut } from "./commun";

const PARCOURS: Record<MotifParcours, { libelle: string; detail: string }> = {
  PREMIERE_ANNEE: { libelle: "Parcours pro dû : 1re année", detail: "Premier entretien à mener dans l'année qui suit l'embauche" },
  PERIODIQUE: { libelle: "Parcours pro dû : périodicité dépassée", detail: "Le dernier entretien dépasse la périodicité réglée dans le Paramétrage" },
  JAMAIS: { libelle: "Parcours pro dû : aucun enregistré", detail: "Aucun entretien de parcours professionnel signé dans Leonida" },
};

type Filtre = "TOUS" | StatutDossier | "ASSIGNER" | "PARCOURS";
const cleGroupe = (d: DossierSuivi) => d.idEvaluateur ?? 0;

/**
 * Dossiers non signés d'une campagne : une ligne par évaluateur (nombre par statut, relance), à déplier pour voir ses
 * dossiers. Un filtre déplie les groupes concernés. Tout ce qui est replié ou filtré reste monté, masqué par `hidden` :
 * une relance déjà envoyée garde sa confirmation, ce qui évite les doublons.
 *
 * `evaluateurs` : choix proposés pour un dossier orphelin (`aAssigner`) ; null hors campagne ouverte.
 */
export function RestantsASigner({
  campagne,
  ouverte,
  dossiers,
  aAssigner,
  evaluateurs,
}: {
  campagne: number;
  ouverte: boolean;
  dossiers: DossierSuivi[];
  aAssigner: number[];
  evaluateurs: ChoixEvaluateur[] | null;
}) {
  const id = useId();
  const orphelins = new Set(evaluateurs ? aAssigner : []);
  const garde = (d: DossierSuivi, f: Filtre) =>
    f === "TOUS" || (f === "ASSIGNER" ? orphelins.has(d.id) : f === "PARCOURS" ? d.parcours !== null : d.statut === f);

  const groupes = new Map<number, DossierSuivi[]>();
  for (const d of dossiers) groupes.set(cleGroupe(d), [...(groupes.get(cleGroupe(d)) ?? []), d]);
  const clesPour = (f: Filtre) => new Set(dossiers.filter((d) => garde(d, f)).map(cleGroupe));
  // Au départ, seuls les dossiers à assigner sont dépliés : ils attendent une action sur la ligne elle-même.
  const depart = () => (groupes.size === 1 ? clesPour("TOUS") : clesPour("ASSIGNER"));

  const [choisi, setChoisi] = useState<Filtre>("TOUS");
  const [ouverts, setOuverts] = useState<ReadonlySet<number>>(depart);

  const filtres = (
    [
      ["TOUS", "Tous"],
      ["ASSIGNER", "À assigner"],
      ...ORDRE_STATUTS.map((s) => [s, STATUTS_DOSSIER[s]] as const),
      ["PARCOURS", "Parcours pro dû"],
    ] as const
  )
    .map(([cle, libelle]) => ({ cle, libelle, nombre: dossiers.filter((d) => garde(d, cle)).length }))
    .filter((f) => f.nombre > 0);
  // Dernier dossier d'un filtre traité : retour à la liste complète.
  const filtre = filtres.some((f) => f.cle === choisi) ? choisi : "TOUS";
  const visibles = clesPour(filtre);
  const toutOuvert = [...visibles].every((c) => ouverts.has(c));

  const filtrer = (f: Filtre) => {
    setChoisi(f);
    setOuverts(f === "TOUS" ? depart() : clesPour(f));
  };
  const basculer = (cle: number) => {
    const s = new Set(ouverts);
    if (!s.delete(cle)) s.add(cle);
    setOuverts(s);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Filtrer les entretiens restants" className="flex flex-wrap gap-1.5">
          {/* Un seul filtre en plus de « Tous » sur la même liste n'apporte rien. */}
          {filtres.some((f) => f.nombre < dossiers.length) &&
            filtres.map((f) => (
              <button
                key={f.cle}
                type="button"
                aria-pressed={f.cle === filtre}
                onClick={() => filtrer(f.cle)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs ${
                  f.cle === filtre ? "border-accent bg-accent/10 font-medium text-texte" : "border-bord text-texte-2 hover:border-bord-champ hover:text-texte"
                }`}
              >
                {f.libelle}
                <span className="tabular-nums">{f.nombre}</span>
              </button>
            ))}
        </div>
        {visibles.size > 1 && (
          <button
            type="button"
            onClick={() => setOuverts(toutOuvert ? new Set() : visibles)}
            className="h-8 rounded-lg px-2 text-xs text-texte-2 hover:bg-surface-2 hover:text-texte"
          >
            {toutOuvert ? "Tout replier" : "Tout déplier"}
          </button>
        )}
      </div>

      <ul className={`${CARTE} divide-y divide-bord overflow-hidden`}>
        {[...groupes].map(([cle, liste]) => {
          const { idEvaluateur, nomEvaluateur, prenomEvaluateur, evaluateurPresent } = liste[0];
          const nom = idEvaluateur === null ? "Sans évaluateur" : `${prenomEvaluateur} ${nomPropre(nomEvaluateur ?? "")}`;
          const deplie = ouverts.has(cle);
          return (
            <li key={cle} hidden={!visibles.has(cle)}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pr-3">
                <button
                  type="button"
                  aria-expanded={deplie}
                  aria-controls={`${id}-${cle}`}
                  onClick={() => basculer(cle)}
                  className="flex min-h-12 min-w-0 grow basis-60 items-center gap-2.5 px-4 py-2 text-left -outline-offset-2 hover:bg-surface-2/60"
                >
                  <ChevronDown size={16} aria-hidden="true" className={`shrink-0 text-texte-2 transition-transform ${deplie ? "" : "-rotate-90"}`} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium break-words">{nom}</span>
                    <span className="flex flex-wrap items-center gap-x-3 text-xs text-texte-2">
                      {pluriel(liste.length, "entretien")}
                      {ORDRE_STATUTS.map((s) => {
                        const n = liste.filter((d) => d.statut === s).length;
                        return (
                          n > 0 && (
                            <span key={s} className="inline-flex items-center gap-1.5">
                              <PointStatut statut={s} />
                              {STATUTS_DOSSIER[s]} : {n}
                            </span>
                          )
                        );
                      })}
                      {idEvaluateur !== null && !evaluateurPresent && <span className="text-alerte">A quitté l&apos;entreprise</span>}
                    </span>
                  </span>
                </button>
                {idEvaluateur !== null && evaluateurPresent && ouverte && <BoutonRelancer campagne={campagne} evaluateur={idEvaluateur} nom={nom} />}
              </div>
              <ul id={`${id}-${cle}`} hidden={!deplie} className="border-t border-bord bg-surface-2/30 py-1.5">
                {liste.map((d) => (
                  <li key={d.id} hidden={!garde(d, filtre)} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-1.5 pr-4 pl-[2.625rem]">
                    <LienSalarie dossier={d} />
                    {d.parcours && (
                      <span title={PARCOURS[d.parcours].detail} className="text-xs font-medium text-alerte">
                        {PARCOURS[d.parcours].libelle}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5 text-xs text-texte-2 sm:w-20">
                      <PointStatut statut={d.statut} />
                      {STATUTS_DOSSIER[d.statut]}
                    </span>
                    {evaluateurs && orphelins.has(d.id) && (
                      <AssignerEvaluateur dossier={d.id} idSalarie={d.idCollaborateur} salarie={`${d.prenom} ${nomPropre(d.nom)}`} choix={evaluateurs} />
                    )}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
