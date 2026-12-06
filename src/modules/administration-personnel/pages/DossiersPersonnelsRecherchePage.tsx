import type { Metadata } from "next";
import { RechercheSalarie } from "../composants/RechercheSalarie";
import { DOSSIERS_PERSONNELS } from "../donnees/chemins";
import { exigerAccesContrats, listerSalariesRecherche } from "../donnees/contrats";
import { prochainMatricule } from "../donnees/dossiers";

export const metadata: Metadata = { title: "Dossier personnel" };

/**
 * Onglet « Dossier personnel » (service RH et RH_ADMIN) : la modale de recherche s'ouvre immédiatement.
 * Au chargement, les dossiers sortis depuis plus de 3 ans sont purgés (via le calcul du prochain matricule).
 */
export default async function DossiersPersonnelsRecherchePage() {
  await exigerAccesContrats();
  const matricule = await prochainMatricule();
  const salaries = await listerSalariesRecherche();
  return (
    <>
      <h1 className="font-titre text-2xl font-semibold">Dossier personnel</h1>
      <p className="mt-1 text-sm text-texte-2">
        Identité, coordonnées, contact d&apos;urgence, rémunération et personnes à charge. Les salariés sortis restent
        consultables 3 ans après leur sortie, puis leur dossier est supprimé et leur matricule libéré.
      </p>
      {matricule !== null && (
        <p className="mt-2 mb-6 text-sm">
          Prochain matricule attribuable : <span className="font-medium tabular-nums">{matricule}</span>
        </p>
      )}
      <RechercheSalarie salaries={salaries} base={DOSSIERS_PERSONNELS} titre="Dossier personnel" sansPeriode />
    </>
  );
}
