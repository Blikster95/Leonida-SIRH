"use client";

import { useId, useMemo, useState } from "react";
import { RotateCcw, Search, X } from "lucide-react";
import { libelleMois } from "../donnees/calendrier";
import type { Statut } from "../donnees/types";
import { CarteVerre } from "./CarteVerre";
import { useAnnuleesVisibles } from "./FiltreHistorique";

/** Ligne de l'historique déjà rendue côté serveur, avec ce qu'il faut pour la filtrer dans le navigateur. */
export type LigneHistorique = {
  id: number;
  statut: Statut;
  /** Motif (type de demande), commentaire et motif de refus, concaténés. */
  texte: string;
  /** Mois couverts par la période (« AAAA-MM »). */
  mois: string[];
  contenu: React.ReactNode;
};

type FiltreStatut = "TOUTES" | "BROUILLON" | "EN_ATTENTE" | "VALIDEE" | "REFUSEE";

const PILULES: { cle: FiltreStatut; libelle: string }[] = [
  { cle: "TOUTES", libelle: "Toutes" },
  { cle: "BROUILLON", libelle: "Brouillons" },
  { cle: "EN_ATTENTE", libelle: "En attente" },
  { cle: "VALIDEE", libelle: "Validées" },
  { cle: "REFUSEE", libelle: "Refusées" },
];

/** Minuscules, sans accents ni espaces superflus. */
const normaliser = (s: string) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Barre compacte au-dessus de « Mes demandes » : recherche instantanée (motif, commentaire), pilules de statut
 * avec compteurs, filtre par mois et « Réinitialiser ». Les demandes annulées restent pilotées par
 * l'interrupteur séparé de `FiltreAnnulees` ; elles ne s'affichent que sous « Toutes ».
 */
export function ListeHistoriqueFiltrable({ lignes }: { lignes: LigneHistorique[] }) {
  const id = useId();
  const annuleesVisibles = useAnnuleesVisibles();
  const [recherche, setRecherche] = useState("");
  const [statut, setStatut] = useState<FiltreStatut>("TOUTES");
  const [mois, setMois] = useState("");

  const index = useMemo(() => lignes.map((l) => ({ ...l, cle: normaliser(l.texte) })), [lignes]);
  const moisDisponibles = useMemo(
    () => [...new Set(lignes.flatMap((l) => l.mois))].sort((a, b) => b.localeCompare(a)),
    [lignes],
  );

  const terme = normaliser(recherche);
  const filtreActif = terme !== "" || statut !== "TOUTES" || mois !== "";

  // Recherche et mois d'abord : les compteurs des pilules en dépendent.
  const candidates = index.filter((l) => (!terme || l.cle.includes(terme)) && (!mois || l.mois.includes(mois)));
  const nonAnnulees = candidates.filter((l) => l.statut !== "ANNULEE");
  const compteurs: Record<FiltreStatut, number> = {
    TOUTES: nonAnnulees.length + (annuleesVisibles ? candidates.length - nonAnnulees.length : 0),
    BROUILLON: nonAnnulees.filter((l) => l.statut === "BROUILLON").length,
    EN_ATTENTE: nonAnnulees.filter((l) => l.statut === "EN_ATTENTE").length,
    VALIDEE: nonAnnulees.filter((l) => l.statut === "VALIDEE").length,
    REFUSEE: nonAnnulees.filter((l) => l.statut === "REFUSEE").length,
  };
  const visibles = candidates.filter((l) =>
    l.statut === "ANNULEE" ? annuleesVisibles && statut === "TOUTES" : statut === "TOUTES" || l.statut === statut,
  );

  // « Brouillons » n'apparaît que s'il y en a, ou tant que ce filtre est choisi (dernier brouillon envoyé ou supprimé).
  const pilules = PILULES.filter((p) => p.cle !== "BROUILLON" || statut === "BROUILLON" || lignes.some((l) => l.statut === "BROUILLON"));

  const reinitialiser = () => {
    setRecherche("");
    setStatut("TOUTES");
    setMois("");
  };

  const toutesAnnuleesMasquees = !annuleesVisibles && lignes.every((l) => l.statut === "ANNULEE");

  return (
    <>
      <div role="search" aria-label="Filtrer mes demandes" className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <label htmlFor={`${id}-recherche`} className="sr-only">
            Rechercher par motif ou commentaire
          </label>
          <Search size={15} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texte-2" />
          <input
            id={`${id}-recherche`}
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Motif ou commentaire…"
            className="h-9 w-full rounded-lg border border-bord-champ bg-surface/70 pr-9 pl-9 text-sm text-texte backdrop-blur-md placeholder:text-texte-2 [&::-webkit-search-cancel-button]:hidden"
          />
          {recherche && (
            <button
              type="button"
              onClick={() => setRecherche("")}
              aria-label="Effacer la recherche"
              className="absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 place-items-center rounded-md text-texte-2 hover:bg-surface-2 hover:text-texte"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        <label htmlFor={`${id}-mois`} className="sr-only">
          Filtrer par mois
        </label>
        <select
          id={`${id}-mois`}
          value={mois}
          onChange={(e) => setMois(e.target.value)}
          className="h-9 rounded-lg border border-bord-champ bg-fond px-3 text-sm"
        >
          <option value="">Tous les mois</option>
          {moisDisponibles.map((m) => (
            <option key={m} value={m}>
              {libelleMois(m).replace(/^./, (c) => c.toUpperCase())}
            </option>
          ))}
        </select>

        <div role="group" aria-label="Filtrer par statut" className="flex flex-wrap items-center gap-1.5">
          {pilules.map((p) => {
            const actif = statut === p.cle;
            return (
              <button
                key={p.cle}
                type="button"
                aria-pressed={actif}
                onClick={() => setStatut(p.cle)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                  actif
                    ? "border-accent bg-accent/15 font-medium text-texte"
                    : "border-bord-champ text-texte-2 hover:border-accent/60 hover:text-texte"
                }`}
              >
                {p.libelle}
                <span
                  className={`min-w-5 rounded-full px-1.5 text-center text-xs tabular-nums ${actif ? "bg-accent/25" : "bg-surface-2"}`}
                >
                  {compteurs[p.cle]}
                </span>
              </button>
            );
          })}
        </div>

        {filtreActif && (
          <button
            type="button"
            onClick={reinitialiser}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm text-texte-2 hover:bg-surface-2 hover:text-texte"
          >
            <RotateCcw size={14} aria-hidden="true" />
            Réinitialiser
          </button>
        )}
      </div>

      <p role="status" className="sr-only">
        {filtreActif ? `${visibles.length} demande${visibles.length > 1 ? "s" : ""} affichée${visibles.length > 1 ? "s" : ""}` : ""}
      </p>

      <CarteVerre as="div" className="overflow-hidden">
        {visibles.length === 0 ? (
          <p className="p-6 text-sm text-texte-2">
            {filtreActif
              ? "Aucune demande ne correspond à ces filtres."
              : toutesAnnuleesMasquees
                ? "Aucune demande en cours. Vos demandes annulées sont masquées."
                : "Aucune demande à afficher."}
          </p>
        ) : (
          // Filet en haut de chaque ligne ; celui de la première ligne visible passe sous le bord de la carte.
          <ul className="-mt-px">
            {visibles.map((l) => (
              <li key={l.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 border-t border-bord px-5 py-4">
                {l.contenu}
              </li>
            ))}
          </ul>
        )}
      </CarteVerre>
    </>
  );
}
