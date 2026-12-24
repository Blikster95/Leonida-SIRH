import { ChargementModule } from "@/core/navigation/ChargementModule";
import { ONGLETS, SOUS_TITRE, TITRE } from "./Onglets";

/** Squelette du module (`loading.tsx`) : titre et onglets réels, identiques pour tous les profils autorisés. */
export function ChargementParametrage() {
  return <ChargementModule titre={TITRE} sousTitre={SOUS_TITRE} onglets={ONGLETS.map(({ cle, libelle, icone: Icone }) => ({ cle, libelle, icone: <Icone size={16} aria-hidden="true" /> }))} />;
}
