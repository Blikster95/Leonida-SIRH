import { Trait } from "@/core/navigation/Chargement";
import { ChargementModule } from "@/core/navigation/ChargementModule";

/** Squelette du module (`loading.tsx`) : titre réel, onglets en attente des droits. */
export const ChargementPaie = () => <ChargementModule className="max-w-7xl" titre="Paie" onglets={3} />;

/** Squelette d'un bulletin (`/paie/bulletins/[id]`) : titre et onglets du module, puis feuille du bulletin. */
export const ChargementBulletin = () => (
  <ChargementModule className="max-w-7xl" titre="Paie" sousTitre={null} onglets={3}>
    <div role="status" data-chargement="" className="max-w-4xl space-y-5">
      <span className="sr-only">Chargement en cours</span>
      <div aria-hidden="true" className="flex h-10 items-center">
        <Trait className="h-3.5 w-32" />
      </div>
      <div aria-hidden="true" className="space-y-6 rounded-2xl border border-bord p-4 sm:p-6">
        <div className="flex justify-between gap-6">
          <Trait className="h-5 w-36" />
          <Trait className="h-5 w-48" />
        </div>
        {["w-44", "w-56", "w-36", "w-52", "w-40", "w-48"].map((largeur) => (
          <div key={largeur} className="flex items-center justify-between gap-6 border-t border-bord pt-3">
            <Trait className={`h-3.5 ${largeur}`} />
            <Trait className="h-3 w-20 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  </ChargementModule>
);
