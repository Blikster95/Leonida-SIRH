/** Pastille orange (comme les alertes orange) : nombre d'actions attendues sur une entrée de menu, masquée à 0. */
export function Pastille({ nombre }: { nombre?: number }) {
  if (!nombre) return null;
  return (
    <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-orange-400 px-1.5 text-xs font-semibold text-slate-950 tabular-nums">
      {nombre}
      <span className="sr-only"> action(s) en attente</span>
    </span>
  );
}
