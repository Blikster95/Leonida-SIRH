"use client";

import { useOptimistic, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, LoaderCircle } from "lucide-react";
import { ecrireKpis, kpisDe, ORDRE_THEMES, THEMES, TOUS_KPIS } from "../donnees/themes";
import { Cases } from "./Cases";

/** Cases des indicateurs à afficher, par thème : chaque choix réécrit le paramètre `kpi` de l'adresse, sans toucher aux filtres. */
export function ChoixKpis({ kpis }: { kpis: string[] }) {
  const router = useRouter();
  const chemin = usePathname();
  const adresse = useSearchParams();
  const [enCours, demarrer] = useTransition();
  // Cases à jour dès le clic : plusieurs clics de suite s'ajoutent, sans attendre la réponse du serveur.
  const [coches, poser] = useOptimistic(kpis);

  const changer = (suite: string[]) => {
    const p = new URLSearchParams(adresse);
    p.set("onglet", "tableau");
    const valeur = ecrireKpis(suite);
    if (valeur) p.set("kpi", valeur);
    else p.delete("kpi");
    demarrer(() => {
      poser(suite);
      router.push(`${chemin}?${p}`, { scroll: false });
    });
  };

  return (
    <details data-tour="vue-globale-tableau-kpis" aria-busy={enCours} className="group rounded-2xl border border-bord bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-2xl p-5 [&::-webkit-details-marker]:hidden">
        <ChevronDown size={18} aria-hidden="true" className="text-texte-2 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        <span className="font-titre text-xl font-semibold">Choisir les indicateurs</span>
        <span className="text-sm text-texte-2 tabular-nums">
          {coches.length} sur {TOUS_KPIS.length}
        </span>
        {enCours && <LoaderCircle size={18} className="animate-spin text-texte-2" aria-label="Mise à jour" />}
      </summary>
      <div className="space-y-5 px-5 pb-5">
        {ORDRE_THEMES.map((t) => {
          const options = kpisDe(t);
          const autres = coches.filter((k) => !options.some((o) => o.valeur === k));
          return <Cases key={t} titre={THEMES[t].titre} options={options} coches={coches} changer={(v) => changer(TOUS_KPIS.filter((k) => v.includes(k) || autres.includes(k)))} />;
        })}
      </div>
    </details>
  );
}
