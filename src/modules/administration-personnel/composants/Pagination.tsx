import { ChevronLeft, ChevronRight } from "lucide-react";
import { nombreDePages, numerosDePages } from "../donnees/pagination";

const bouton =
  "inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-xl border px-2 max-sm:min-w-8 max-sm:px-0 text-sm tabular-nums disabled:cursor-not-allowed disabled:opacity-50";
const neutre = "border-bord bg-surface enabled:hover:bg-surface-2";

/** `unite` : nom compté dans le total (« salarié » par défaut), mis au pluriel par un « s ». */
type Props = { page: number; total: number; onChange: (page: number) => void; unite?: string };

export function Pagination({ page, total, onChange, unite = "salarié" }: Props) {
  const nb = nombreDePages(total);
  return (
    <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
      <p className="text-sm text-texte-2 tabular-nums">
        Page {page} sur {nb} · {total} {unite}{total > 1 ? "s" : ""} au total
      </p>
      <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-1">
        <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className={`${bouton} ${neutre}`}>
          <ChevronLeft size={16} aria-hidden="true" />
          <span className="max-sm:sr-only">Précédent</span>
        </button>
        {numerosDePages(page, nb).map((n, i) =>
          n === null ? (
            <span key={`vide-${i}`} aria-hidden="true" className="px-1 text-texte-2">…</span>
          ) : (
            <button
              key={n}
              type="button"
              aria-label={`Page ${n}`}
              aria-current={n === page ? "page" : undefined}
              onClick={() => onChange(n)}
              className={`${bouton} ${n === page ? "degrade-action border-transparent font-medium text-white" : neutre}`}
            >
              {n}
            </button>
          ),
        )}
        <button type="button" disabled={page >= nb} onClick={() => onChange(page + 1)} className={`${bouton} ${neutre}`}>
          <span className="max-sm:sr-only">Suivant</span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
