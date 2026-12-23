import type { MasseSalariale } from "../donnees/masseSalariale";
import { formaterEuros, libelleMois } from "../donnees/types";

/** Teintes de l'aurore (bleu, magenta, ambre), ajustées pour rester distinctes en clair, en sombre et pour un daltonien. */
const SERIES = [
  { cle: "coutEmployeur", libelle: "Coût employeur", couleur: "#4f70e6" },
  { cle: "brut", libelle: "Brut", couleur: "#c93fb5" },
  { cle: "net", libelle: "Net à payer", couleur: "#c9782f" },
] as const;

const COMPACT = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });
const nomMois = (mois: number, format: "short" | "narrow") => new Intl.DateTimeFormat("fr-FR", { month: format, timeZone: "UTC" }).format(new Date(Date.UTC(2026, mois - 1, 1)));

/** Pas « rond » (1, 2, 2,5 ou 5 × 10ⁿ) pour 4 graduations au plus. */
function pasAxe(max: number): number {
  const brut = Math.max(max, 1) / 4;
  const puissance = 10 ** Math.floor(Math.log10(brut));
  return [1, 2, 2.5, 5, 10].map((m) => m * puissance).find((p) => p >= brut)!;
}

/** Brut, net et coût employeur par période validée : colonnes groupées, détail au survol ou au clavier sur écran large (sinon : tableau). */
export function EvolutionMasse({ evolution, moisActif }: { evolution: MasseSalariale["evolution"]; moisActif: number | null }) {
  const max = Math.max(0, ...evolution.map((e) => Math.max(e.coutEmployeur, e.brut, e.net)));
  const pas = pasAxe(max);
  const graduations = Array.from({ length: Math.max(1, Math.ceil(max / pas)) + 1 }, (_, i) => i * pas);
  const sommet = graduations[graduations.length - 1];

  return (
    <div>
      <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-texte-2">
        {SERIES.map((s) => (
          <li key={s.cle} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-sm" style={{ background: s.couleur }} />
            {s.libelle}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <div aria-hidden="true" className="relative h-56 w-12 shrink-0 text-right text-xs text-texte-2 tabular-nums">
          {graduations.map((g) => (
            <span key={g} className="absolute right-0 translate-y-1/2 whitespace-nowrap" style={{ bottom: `${(g / sommet) * 100}%` }}>
              {COMPACT.format(g)} €
            </span>
          ))}
        </div>
        <div className="relative h-56 min-w-0 flex-1">
          {graduations.map((g) => (
            <span key={g} aria-hidden="true" className="absolute inset-x-0 border-t border-bord" style={{ bottom: `${(g / sommet) * 100}%` }} />
          ))}
          <ul className="absolute inset-0 flex">
            {evolution.map((e, i) => (
              <li
                key={e.mois}
                tabIndex={0}
                aria-label={`${libelleMois(e)} : ${SERIES.map((s) => `${s.libelle.toLowerCase()} ${formaterEuros(e[s.cle])}`).join(", ")}`}
                className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 rounded-lg hover:bg-surface-2/60 focus-visible:bg-surface-2/60"
              >
                {SERIES.map((s) => (
                  <span
                    key={s.cle}
                    aria-hidden="true"
                    className="w-full max-w-5 rounded-t-sm"
                    style={{ height: `${(Math.max(0, e[s.cle]) / sommet) * 100}%`, background: s.couleur }}
                  />
                ))}
                <span aria-hidden="true" className={`absolute top-full pt-2 text-xs ${e.mois === moisActif ? "font-semibold text-texte" : "text-texte-2"}`}>
                  <span className="sm:hidden">{nomMois(e.mois, "narrow")}</span>
                  <span className="hidden sm:inline">{nomMois(e.mois, "short")}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-2 z-10 hidden w-max rounded-xl border border-bord-champ bg-surface p-3 text-xs shadow-[0_16px_40px_rgb(5_8_22/0.35)] lg:group-hover:block lg:group-focus-visible:block ${
                    i < evolution.length / 2 ? "left-1/2" : "right-1/2"
                  }`}
                >
                  <span className="mb-1.5 block font-medium first-letter:uppercase">{libelleMois(e)}</span>
                  {SERIES.map((s) => (
                    <span key={s.cle} className="flex items-center gap-1.5 py-0.5 text-texte-2">
                      <span className="size-2 rounded-sm" style={{ background: s.couleur }} />
                      {s.libelle}
                      <span className="ml-auto pl-4 font-medium text-texte tabular-nums">{formaterEuros(e[s.cle])}</span>
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div aria-hidden="true" className="h-8" />
    </div>
  );
}
