import { ArrowUpRight } from "lucide-react";
import { LienSurvol } from "@/core/navigation/LienSurvol";
import { lireIndicateursGlobaux, type ThemeGlobal } from "@/workflows/indicateurs-globaux";
import type { Chiffre } from "../donnees/calculs";
import { chiffresDuTheme } from "../donnees/kpis";
import { kpisDe, porteeDe, THEMES, themesDe, type Theme } from "../donnees/themes";

type Bloc = { theme: Theme; /** null : module illisible. */ chiffres: Chiffre[] | null; lien: string | null };

/**
 * Indicateurs cochés, regroupés par thème. Les effectifs viennent du tableau de bord ; les autres thèmes, de leur module, lu seulement si
 * un de ses indicateurs est coché. `lienEffectifs` : null pour un directeur ou un manager, qui n'ont pas accès à l'Administration du
 * personnel. `equipe` : subordonnés directs de ce manager ; null, toute l'entreprise.
 */
export async function Themes({ kpis, effectifs, periode, lienEffectifs, equipe }: { kpis: string[]; effectifs: Chiffre[]; periode: { du: string; au: string }; lienEffectifs: string | null; equipe: number | null }) {
  const themes = themesDe(equipe !== null).filter((t) => kpisDe(t, equipe !== null).some((k) => kpis.includes(k.valeur)));
  const externes = themes.filter((t): t is ThemeGlobal => t !== "effectifs");
  const lus = await lireIndicateursGlobaux(externes, periode, equipe);
  const externe = <T extends ThemeGlobal>(theme: T): Bloc => {
    const i = lus[theme];
    return { theme, chiffres: i ? chiffresDuTheme(theme, i, kpis) : null, lien: i?.lien ?? null };
  };
  const blocs = themes.map((t): Bloc => (t === "effectifs" ? { theme: t, chiffres: effectifs, lien: lienEffectifs } : externe(t)));
  if (!blocs.length) return <p className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-8 text-center text-sm text-texte-2">Aucun indicateur à afficher : cochez-en au moins un dans une catégorie affichée.</p>;
  return (
    <div data-tour="vue-globale-tableau-themes" className="space-y-6">
      {blocs.map(({ theme, chiffres, lien }) => (
        <section key={theme} aria-labelledby={`theme-${theme}`}>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h2 id={`theme-${theme}`} className="font-titre text-lg font-semibold">{THEMES[theme].titre}</h2>
              <p className="text-xs text-texte-2">{porteeDe(theme, equipe !== null)}</p>
            </div>
            {lien && (
              <LienSurvol href={lien} className="inline-flex items-center gap-1 text-sm text-accent hover:underline">
                Ouvrir {THEMES[theme].module} <ArrowUpRight size={16} aria-hidden="true" />
              </LienSurvol>
            )}
          </div>
          {chiffres ? (
            <Chiffres chiffres={chiffres} />
          ) : (
            <p role="status" className="rounded-2xl border border-dashed border-bord bg-surface p-4 text-sm text-texte-2">Chiffres indisponibles pour le moment.</p>
          )}
        </section>
      ))}
    </div>
  );
}

/** Tuiles de chiffres, communes aux thèmes et à l'analyse des effectifs. */
export function Chiffres({ chiffres, repere }: { chiffres: Chiffre[]; repere?: string }) {
  return (
    <dl data-tour={repere} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {chiffres.map((c) => (
        <div key={c.libelle} className="rounded-2xl border border-bord bg-surface p-4">
          <dt className="text-xs text-texte-2">{c.libelle}</dt>
          <dd className="mt-1 font-titre text-2xl font-semibold">{c.valeur}</dd>
          {c.detail && <dd className="mt-1 text-xs text-texte-2">{c.detail}</dd>}
        </div>
      ))}
    </dl>
  );
}
