import { lireCycles, lireMajorations } from "../../donnees/parametrage";
import { ANNEES } from "../../donnees/typesParametrage";
import { Cycles } from "./Cycles";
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
 * Espace Paramétrage : cycles de travail, majorations des heures supplémentaires, jours fériés et ponts.
 * Phase de build : accessible à tout salarié connecté (voir CLAUDE.md).
 */
export async function EspaceParametrage({ params }: { params: ParamsParametrage }) {
  const [cycles, regles] = await Promise.all([lireCycles(), lireMajorations()]);
  return (
    <div className="space-y-10">
      <Cycles cycles={cycles} />
      <Majorations regles={regles} />
      <JoursFeries annee={choisirAnnee(params.annee)} />
    </div>
  );
}
