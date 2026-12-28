"use client";

import { useOptimistic, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { FiltreCategories } from "@/core/navigation/FiltreCategories";
import { ecrireKpis, ecrireThemes, kpisDe, THEMES, themesDe, tousKpis, type Theme } from "../donnees/themes";
import { Cases } from "./Cases";

type Choix = { themes: Theme[]; kpis: string[] };

/**
 * Catégories affichées (paramètre `themes`), puis cases de leurs indicateurs (`kpi`) : chaque choix réécrit l'adresse, sans toucher aux
 * filtres. Un indicateur coché puis masqué avec sa catégorie le reste. `equipe` : choix restreint d'un manager.
 */
export function ChoixKpis({ themes, kpis, equipe }: Choix & { equipe: boolean }) {
  const tous = tousKpis(equipe);
  const router = useRouter();
  const chemin = usePathname();
  const adresse = useSearchParams();
  const [enCours, demarrer] = useTransition();
  // Cases à jour dès le clic : plusieurs clics de suite s'ajoutent, sans attendre la réponse du serveur.
  const [choix, poser] = useOptimistic<Choix>({ themes, kpis });

  const changer = (modif: Partial<Choix>) => {
    const suite = { ...choix, ...modif };
    const p = new URLSearchParams(adresse);
    p.set("onglet", "tableau");
    for (const [cle, valeur] of [["themes", ecrireThemes(suite.themes, equipe)], ["kpi", ecrireKpis(suite.kpis, equipe)]]) {
      if (valeur) p.set(cle, valeur);
      else p.delete(cle);
    }
    demarrer(() => {
      poser(suite);
      router.push(`${chemin}?${p}`, { scroll: false });
    });
  };
  const proposes = choix.themes.flatMap((t) => kpisDe(t, equipe).map((k) => k.valeur));

  return (
    <section aria-labelledby="titre-kpis" data-tour="vue-globale-tableau-kpis" aria-busy={enCours} className="rounded-2xl border border-bord bg-surface p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
        <h2 id="titre-kpis" className="font-titre text-xl font-semibold">Choisir les indicateurs</h2>
        <span className="text-sm text-texte-2 tabular-nums">
          {proposes.filter((k) => choix.kpis.includes(k)).length} sur {proposes.length}
        </span>
        {enCours && <LoaderCircle size={18} className="animate-spin text-texte-2" aria-label="Mise à jour" />}
        <div className="w-full sm:ml-auto sm:w-64">
          <FiltreCategories
            options={themesDe(equipe).map((t) => ({ valeur: t, libelle: THEMES[t].titre }))}
            affichees={choix.themes}
            changer={(v) => changer({ themes: themesDe(equipe).filter((t) => v.includes(t)) })}
          />
        </div>
      </div>
      {choix.themes.length > 0 ? (
        <div className="mt-5 space-y-5">
          {choix.themes.map((t) => {
            const options = kpisDe(t, equipe);
            const autres = choix.kpis.filter((k) => !options.some((o) => o.valeur === k));
            return <Cases key={t} titre={THEMES[t].titre} options={options} coches={choix.kpis} changer={(v) => changer({ kpis: tous.filter((k) => v.includes(k) || autres.includes(k)) })} />;
          })}
        </div>
      ) : (
        <p className="mt-4 text-sm text-texte-2">Choisissez au moins une catégorie pour afficher ses indicateurs.</p>
      )}
    </section>
  );
}
