import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { lireMajorations } from "../../donnees/parametrage";
import { ANNEES } from "../../donnees/typesParametrage";
import { JoursFeries } from "./JoursFeries";
import { Majorations } from "./Majorations";

export type ParamsParametrage = { annee?: string };

/** Année affichée : celle de l'URL, sinon l'année en cours (à Paris) si elle est proposée, sinon la première. */
function choisirAnnee(demandee: string | undefined): (typeof ANNEES)[number] {
  const parmi = (a: number) => ANNEES.find((x) => x === a);
  const enCours = Number(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric" }).format(new Date()));
  return parmi(Number(demandee)) ?? parmi(enCours) ?? ANNEES[0];
}

/**
 * Espace Paramétrage : majorations des heures supplémentaires, jours fériés et ponts.
 * Les cycles de travail se gèrent dans le module Paramétrage (`/parametrage?onglet=cycles`).
 * Réservé aux RH / Admin (contrôlé par la page et par chaque action).
 */
export async function EspaceParametrage({ params }: { params: ParamsParametrage }) {
  const regles = await lireMajorations();
  return (
    <div className="space-y-10">
      <p className="-mb-4 flex flex-wrap items-center gap-2 text-xs text-texte-2">
        <Info size={14} aria-hidden="true" className="shrink-0 text-accent" />
        Les cycles de travail (35h, 39h, forfait jours) se gèrent désormais dans le module Paramétrage.
        <Link href="/parametrage?onglet=cycles" className="inline-flex items-center gap-1 font-medium text-accent hover:underline">
          Ouvrir
          <ArrowRight size={12} aria-hidden="true" />
        </Link>
      </p>
      <Majorations regles={regles} />
      <JoursFeries annee={choisirAnnee(params.annee)} />
    </div>
  );
}
