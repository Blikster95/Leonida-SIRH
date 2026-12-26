import { Trait } from "@/core/navigation/Chargement";
import { ChargementModule } from "@/core/navigation/ChargementModule";

/** Squelette du module (`loading.tsx`) : titre réel, onglets en attente des droits. */
export const ChargementEntretiens = () => <ChargementModule titre="Entretiens & Performance" sousTitre="Entretiens annuels, points de mi-année et entretiens de parcours professionnel" onglets={3} />;

/** Squelette d'un dossier d'entretien (`/entretiens/[id]`) : retour, salarié, campagne, puis rubriques du formulaire. */
export function ChargementDossierEntretien() {
  return (
    <div role="status" data-chargement="" className="max-w-6xl space-y-5">
      <span className="sr-only">Chargement en cours</span>
      <div aria-hidden="true" className="space-y-2.5">
        <Trait className="mb-4 h-3.5 w-32" />
        <Trait className="h-7 w-64" />
        <Trait className="h-3 w-48" />
        <Trait className="h-3 w-80" />
      </div>
      {["w-40", "w-56"].map((largeur) => (
        <div key={largeur} aria-hidden="true" className="space-y-4 rounded-2xl border border-bord p-5">
          <Trait className={`h-4 ${largeur}`} />
          <Trait className="h-3 w-full" />
          <Trait className="h-3 w-3/4" />
          <Trait className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}
