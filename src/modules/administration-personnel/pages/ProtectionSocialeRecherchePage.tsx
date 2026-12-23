import type { Metadata } from "next";
import { PROTECTION_SOCIALE } from "../donnees/chemins";
import { CadreAdp } from "./CadreAdp";

export const metadata: Metadata = { title: "Protection sociale" };

/** Onglet « Protection sociale » (service RH et RH_ADMIN) sans salarié sélectionné : la recherche commune est en haut du module. */
export default async function ProtectionSocialeRecherchePage() {
  return (
    <CadreAdp actif={PROTECTION_SOCIALE}>
      <div data-tour="adp-protection-accueil">
        <h2 className="font-titre text-xl font-semibold">Protection sociale</h2>
        <p className="mt-1 text-sm text-texte-2">
          Mutuelle et prévoyance des salariés. Recherchez un salarié ci-dessus pour consulter et modifier ses couvertures.
        </p>
      </div>
    </CadreAdp>
  );
}
