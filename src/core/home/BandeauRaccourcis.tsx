"use client";

import { useSearchParams } from "next/navigation";
import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { avecVisite } from "@/core/visiteGuidee/adresse";
import { useId, useState, useSyncExternalStore } from "react";
import { Check, RotateCcw, SlidersHorizontal } from "lucide-react";
import type { Role } from "@/core/auth/session";
import { cataloguePour, MAX_RACCOURCIS, raccourcisParDefaut } from "./raccourcis";

const EVENEMENT = "leonida:raccourcis";

/** Choix stocké dans le navigateur, par salarié : simple préférence d'affichage. */
function useChoixStocke(cle: string) {
  const valeur = useSyncExternalStore(
    (rappel) => {
      window.addEventListener("storage", rappel);
      window.addEventListener(EVENEMENT, rappel);
      return () => {
        window.removeEventListener("storage", rappel);
        window.removeEventListener(EVENEMENT, rappel);
      };
    },
    () => {
      try {
        return localStorage.getItem(cle);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const ecrire = (ids: string[] | null) => {
    try {
      if (ids === null) localStorage.removeItem(cle);
      else localStorage.setItem(cle, JSON.stringify(ids));
    } catch {
      /* stockage indisponible : le choix vaut pour la page seulement */
    }
    window.dispatchEvent(new Event(EVENEMENT));
  };
  return [valeur, ecrire] as const;
}

export function BandeauRaccourcis({ idCollaborateur, role, service }: { idCollaborateur: number; role: Role; service: string }) {
  const catalogue = cataloguePour(role, service);
  // Accueil ouvert par une visite guidée (`visite=1`) : la page du raccourci l'est aussi, en lecture seule.
  const visite = useSearchParams().get("visite") === "1";
  const [brut, ecrire] = useChoixStocke(`leonida:raccourcis:${idCollaborateur}`);
  const [edition, setEdition] = useState(false);
  const idPanneau = useId();

  let choisis = raccourcisParDefaut(role);
  if (brut) {
    try {
      const lus = JSON.parse(brut);
      if (Array.isArray(lus)) choisis = lus.filter((id) => catalogue.some((r) => r.id === id)).slice(0, MAX_RACCOURCIS);
    } catch {
      /* valeur illisible : raccourcis par défaut */
    }
  }
  // Ordre de la sélection : défaut du rôle, puis chaque ajout à la suite.
  const visibles = choisis.flatMap((id) => catalogue.filter((r) => r.id === id));

  const basculer = (id: string) =>
    ecrire(choisis.includes(id) ? choisis.filter((c) => c !== id) : [...choisis, id].slice(0, MAX_RACCOURCIS));

  return (
    <section data-tour="raccourcis" aria-labelledby="titre-raccourcis" className="scroll-mt-20 rounded-2xl border border-bord bg-surface/70 p-4 backdrop-blur-md sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 id="titre-raccourcis" className="font-titre text-base font-semibold">
          Mes raccourcis rapides
        </h2>
        <button
          type="button"
          data-tour="raccourcis-personnaliser"
          aria-expanded={edition}
          aria-controls={idPanneau}
          onClick={() => setEdition((e) => !e)}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-texte-2 hover:bg-surface-2 hover:text-texte"
        >
          <SlidersHorizontal size={14} aria-hidden="true" />
          {edition ? "Terminer" : "Personnaliser"}
        </button>
      </div>

      {visibles.length === 0 ? (
        <p className="text-sm text-texte-2">Aucun raccourci sélectionné. Cliquez sur « Personnaliser » pour en ajouter.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {visibles.map(({ id, libelle, href, icone: Icone }) => (
            <li key={id}>
              <Link
                href={visite ? avecVisite(href) : href}
                className="carte-module flex h-full min-h-24 flex-col items-center justify-center gap-2 rounded-xl p-3 text-center"
              >
                <span className="degrade-action grid size-10 place-items-center rounded-xl text-white">
                  <Icone size={20} aria-hidden="true" />
                </span>
                <span className="text-sm font-medium">{libelle}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div id={idPanneau} hidden={!edition} className="mt-4 rounded-xl border border-bord-champ bg-surface-2 p-4">
        <fieldset>
          <legend className="mb-3 text-sm text-texte-2">
            Cochez vos raccourcis favoris ({choisis.length} / {MAX_RACCOURCIS} maximum).
          </legend>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {catalogue.map(({ id, libelle, icone: Icone }) => {
              const coche = choisis.includes(id);
              const bloque = !coche && choisis.length >= MAX_RACCOURCIS;
              return (
                <li key={id}>
                  <label
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2 text-sm ${coche ? "border-accent bg-surface" : "border-bord"} ${bloque ? "opacity-50" : "cursor-pointer hover:bg-surface"}`}
                  >
                    <input
                      type="checkbox"
                      checked={coche}
                      disabled={bloque}
                      onChange={() => basculer(id)}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`grid size-5 shrink-0 place-items-center rounded border peer-focus-visible:outline-2 peer-focus-visible:outline-accent ${coche ? "degrade-action border-transparent text-white" : "border-bord-champ"}`}
                    >
                      {coche && <Check size={14} />}
                    </span>
                    <Icone size={16} className="shrink-0 text-accent" aria-hidden="true" />
                    {libelle}
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
        <button
          type="button"
          onClick={() => ecrire(null)}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-bord px-3 py-1.5 text-xs text-texte-2 hover:bg-surface hover:text-texte"
        >
          <RotateCcw size={14} aria-hidden="true" />
          Réinitialiser par défaut
        </button>
      </div>
    </section>
  );
}
