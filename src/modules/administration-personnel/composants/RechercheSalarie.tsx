"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { ModaleRechercheSalarie, type SalarieRecherche } from "./ModaleRechercheSalarie";

/** Contrat / Événement / Dossier personnel : la modale de recherche s'ouvre dès l'arrivée ; un bouton la rouvre. */
export function RechercheSalarie({
  salaries,
  base,
  titre,
  sansPeriode,
}: {
  salaries: SalarieRecherche[];
  base: string;
  titre: string;
  sansPeriode?: boolean;
}) {
  const [ouverte, setOuverte] = useState(true);
  return (
    <>
      <button
        type="button"
        onClick={() => setOuverte(true)}
        className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-5 text-sm font-medium text-slate-900 shadow hover:bg-slate-100"
      >
        <Search size={16} aria-hidden="true" /> Rechercher un salarié
      </button>
      {ouverte && <ModaleRechercheSalarie salaries={salaries} base={base} titre={titre} sansPeriode={sansPeriode} onFermer={() => setOuverte(false)} />}
    </>
  );
}
