import type { Metadata } from "next";
import { EVENEMENTS } from "../donnees/chemins";
import { CadreAdp } from "./CadreAdp";

export const metadata: Metadata = { title: "Suivi des événements" };

/** Onglet « Événements » (service RH et RH_ADMIN) sans salarié sélectionné : la recherche commune est en haut du module. */
export default async function EvenementsRecherchePage() {
  return (
    <CadreAdp actif={EVENEMENTS}>
      <div data-tour="adp-evenement-accueil">
        <h2 className="font-titre text-xl font-semibold">Événements</h2>
        <p className="mt-1 text-sm text-texte-2">
          Arrêts maladie, congés, suspensions de contrat… synchronisés avec la GTA (hors télétravail). Recherchez un salarié
          ci-dessus pour consulter et corriger ses événements d&apos;absence.
        </p>
      </div>
    </CadreAdp>
  );
}
