import type { Metadata } from "next";
import { RechercheSalarie } from "../composants/RechercheSalarie";
import { EVENEMENTS } from "../donnees/chemins";
import { listerSalariesRecherche } from "../donnees/contrats";

export const metadata: Metadata = { title: "Suivi des événements" };

/** Onglet « Événement » (service RH et RH_ADMIN) : la modale de recherche s'ouvre immédiatement. */
export default async function EvenementsRecherchePage() {
  const salaries = await listerSalariesRecherche();
  return (
    <>
      <h1 className="font-titre text-2xl font-semibold">Suivi des événements</h1>
      <p className="mt-1 mb-6 text-sm text-texte-2">
        Arrêts maladie, congés, suspensions de contrat… synchronisés avec la GTA (hors télétravail). Recherchez un salarié
        pour consulter et corriger ses événements d&apos;absence.
      </p>
      <RechercheSalarie salaries={salaries} base={EVENEMENTS} titre="Suivi des événements" />
    </>
  );
}
