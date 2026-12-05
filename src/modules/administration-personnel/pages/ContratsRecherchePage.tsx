import type { Metadata } from "next";
import { Annuaire } from "../composants/Annuaire";
import { CONTRATS } from "../donnees/chemins";
import { listerSalariesContrats } from "../donnees/contrats";

export const metadata: Metadata = { title: "Contrats" };

/** « Contrat » : recherche du salarié (comme l'annuaire), puis gestion de ses périodes en page entière. */
export default async function ContratsRecherchePage() {
  const collaborateurs = await listerSalariesContrats();
  return (
    <>
      <h1 className="font-titre text-2xl font-semibold">Contrats</h1>
      <p className="mt-1 mb-6 text-sm text-texte-2">
        Recherchez un salarié par nom, prénom ou matricule pour gérer ses périodes contractuelles.
      </p>
      <Annuaire collaborateurs={collaborateurs} base={CONTRATS} pageEntiere />
    </>
  );
}
