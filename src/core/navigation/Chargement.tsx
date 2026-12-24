const BLOC = "animate-pulse rounded-2xl bg-surface-2 motion-reduce:animate-none";

/** Squelette du contenu d'un onglet pendant la lecture des données. `data-chargement` : les visites guidées attendent les blocs (`enChargement`). */
export function ChargementContenu() {
  return (
    <div role="status" data-chargement="" className="space-y-4">
      <span className="sr-only">Chargement en cours</span>
      <div className={`h-28 ${BLOC}`} />
      <div className={`h-64 ${BLOC}`} />
    </div>
  );
}

/** Squelette d'une page (`loading.tsx`) : titre, puis contenu. */
export default function Chargement() {
  return (
    <div className="max-w-6xl">
      <div className={`mb-8 h-12 w-64 ${BLOC}`} />
      <ChargementContenu />
    </div>
  );
}
