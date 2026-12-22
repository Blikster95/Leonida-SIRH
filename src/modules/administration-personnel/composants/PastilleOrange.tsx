/**
 * Pastille orange « action attendue », même teinte que les pastilles d'alerte orange de la barre supérieure
 * (`bg-orange-400`) : point seul, ou compteur si `nombre` est fourni.
 */
export function PastilleOrange({ nombre, libelle }: { nombre?: number; libelle: string }) {
  if (nombre === undefined) {
    return (
      <span className="inline-flex shrink-0 items-center">
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-orange-400" />
        <span className="sr-only">{libelle}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-orange-400 px-1.5 text-xs font-semibold text-slate-950 tabular-nums">
      {nombre}
      <span className="sr-only"> {libelle}</span>
    </span>
  );
}
