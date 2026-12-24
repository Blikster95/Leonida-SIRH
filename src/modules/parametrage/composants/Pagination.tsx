import { LienSurvol as Link } from "@/core/navigation/LienSurvol";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Barre de pagination du module (serveur et navigateur) : Précédent / numéros / Suivant et compteur total.
 * `aller` : changement de page dans le navigateur (listes des référentiels) ; `lien` : page d'URL (Historique).
 * Numéros par fenêtres : première, dernière, page active ± 1, « … » entre les sauts.
 */
export function Pagination({
  page,
  pages,
  total,
  unite,
  aller,
  lien,
}: {
  page: number;
  pages: number;
  total: number;
  /** Unité au singulier et au pluriel (« élément », « éléments »). */
  unite: [string, string];
  aller?: (page: number) => void;
  lien?: (page: number) => string;
}) {
  const numeros = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const base = "grid h-8 min-w-8 place-items-center rounded-lg px-2 text-sm";
  const inactif = `${base} text-texte-2 opacity-40`;
  const bouton = (n: number, contenu: React.ReactNode, etiquette: string, desactive = false, courant = false) => {
    const classe = courant ? `${base} bg-(image:--degrade) font-medium text-white` : `${base} text-texte-2 hover:bg-surface-2 hover:text-texte`;
    if (desactive) return <span className={inactif} aria-hidden="true">{contenu}</span>;
    if (lien)
      return (
        <Link href={lien(n)} scroll={false} aria-label={etiquette} aria-current={courant ? "page" : undefined} className={classe}>
          {contenu}
        </Link>
      );
    return (
      <button type="button" onClick={() => aller?.(n)} aria-label={etiquette} aria-current={courant ? "page" : undefined} className={classe}>
        {contenu}
      </button>
    );
  };

  return (
    <nav aria-label="Pagination" className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-texte-2">
      <span>
        Page {page} sur {pages} · {total} {total > 1 ? unite[1] : unite[0]} au total
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          {bouton(page - 1, <ChevronLeft size={16} aria-hidden="true" />, "Page précédente", page <= 1)}
          {numeros.map((n, i) => (
            <span key={n} className="flex items-center gap-1">
              {i > 0 && n - numeros[i - 1] > 1 && <span aria-hidden="true">…</span>}
              {bouton(n, n, `Page ${n}`, false, n === page)}
            </span>
          ))}
          {bouton(page + 1, <ChevronRight size={16} aria-hidden="true" />, "Page suivante", page >= pages)}
        </div>
      )}
    </nav>
  );
}
