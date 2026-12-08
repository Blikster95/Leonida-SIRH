import type { Metadata } from "next";
import { RechercheSalarie } from "../composants/RechercheSalarie";
import { PROTECTION_SOCIALE } from "../donnees/chemins";
import { listerSalariesRecherche } from "../donnees/contrats";

export const metadata: Metadata = { title: "Protection sociale" };

/** Onglet « Protection sociale » (service RH et RH_ADMIN) : même modale de recherche que « Contrat » et « Événement ». */
export default async function ProtectionSocialeRecherchePage() {
  const salaries = await listerSalariesRecherche();
  return (
    <>
      <h1 className="font-titre text-2xl font-semibold">Protection sociale</h1>
      <p className="mt-1 mb-6 text-sm text-texte-2">
        Mutuelle et prévoyance des salariés. Recherchez un salarié par matricule, nom ou prénom pour consulter et modifier ses
        couvertures.
      </p>
      <RechercheSalarie salaries={salaries} base={PROTECTION_SOCIALE} titre="Protection sociale" />
    </>
  );
}
