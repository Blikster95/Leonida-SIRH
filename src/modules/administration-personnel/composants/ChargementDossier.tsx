import { ChargementContenu } from "@/core/navigation/Chargement";

/** Squelette d'un dossier dans le panneau de l'annuaire (`loading.tsx`), aux marges de `DossierVue` et sous le bouton « Fermer ». */
export function ChargementDossier() {
  return (
    <div className="p-4 pt-16 sm:p-6 sm:pt-16">
      <ChargementContenu />
    </div>
  );
}
