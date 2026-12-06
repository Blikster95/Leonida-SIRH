import type { Metadata } from "next";
import { RechercheSalarie } from "../composants/RechercheSalarie";
import { CONTRATS } from "../donnees/chemins";
import { listerSalariesRecherche } from "../donnees/contrats";

export const metadata: Metadata = { title: "Contrats" };

/**
 * « Contrat » : la modale de recherche (N° période, Matricule, Nom, Prénom) s'ouvre immédiatement, comme sur
 * « Événement », puis la gestion des périodes s'ouvre en page entière sur la période choisie.
 */
export default async function ContratsRecherchePage() {
  const salaries = await listerSalariesRecherche();
  return (
    <>
      <h1 className="font-titre text-2xl font-semibold">Contrats</h1>
      <p className="mt-1 mb-6 text-sm text-texte-2">
        Recherchez un salarié par matricule, nom ou prénom pour gérer ses périodes contractuelles.
      </p>
      <RechercheSalarie salaries={salaries} base={CONTRATS} titre="Contrats" />
    </>
  );
}
