import type { Metadata } from "next";
import { CONTRATS } from "../donnees/chemins";
import { CadreAdp } from "./CadreAdp";

export const metadata: Metadata = { title: "Contrats" };

/** Onglet « Contrat » (service RH et RH_ADMIN) sans salarié sélectionné : la recherche commune est en haut du module. */
export default async function ContratsRecherchePage() {
  return (
    <CadreAdp actif={CONTRATS}>
      <div data-tour="adp-contrat-accueil">
        <h2 className="font-titre text-xl font-semibold">Contrat</h2>
        <p className="mt-1 text-sm text-texte-2">
          Périodes contractuelles et avenants. Recherchez un salarié ci-dessus pour afficher ses contrats.
        </p>
      </div>
    </CadreAdp>
  );
}
