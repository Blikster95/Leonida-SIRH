const TRAIT =
  "block max-w-full rounded-full bg-surface-2 opacity-100 transition-opacity delay-150 duration-300 starting:opacity-0 motion-reduce:transition-none";

/** Trait gris à la place d'un texte. Il n'apparaît qu'après un court délai : un chargement rapide ne clignote pas. */
export const Trait = ({ className }: { className: string }) => <span aria-hidden="true" className={`${TRAIT} ${className}`} />;

/** Largeurs inégales, comme de vrais libellés. */
const LIGNES = ["w-44", "w-56", "w-36", "w-52", "w-40"];

/** Squelette du contenu d'un onglet pendant la lecture des données. `data-chargement` : les visites guidées attendent les blocs (`enChargement`). */
export function ChargementContenu() {
  return (
    <div role="status" data-chargement="" className="space-y-4">
      <span className="sr-only">Chargement en cours</span>
      <div aria-hidden="true" className="space-y-2.5">
        <Trait className="h-4 w-48" />
        <Trait className="h-3 w-80" />
      </div>
      <div aria-hidden="true" className="divide-y divide-bord rounded-2xl border border-bord">
        {LIGNES.map((largeur) => (
          <div key={largeur} className="flex items-center justify-between gap-6 px-5 py-4">
            <Trait className={`h-3.5 ${largeur}`} />
            <Trait className="h-3 w-20 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Squelette d'une page sans titre fixe (`loading.tsx`) : titre, puis contenu. Un module à onglets utilise `ChargementModule`. */
export default function Chargement() {
  return (
    <div className="max-w-6xl">
      <Trait className="mb-8 h-7 w-56" />
      <ChargementContenu />
    </div>
  );
}
