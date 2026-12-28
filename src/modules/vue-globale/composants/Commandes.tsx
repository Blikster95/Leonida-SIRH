"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChartArea, ChartBar, ChartPie, LoaderCircle, Triangle, type LucideIcon } from "lucide-react";
import { AXES, DATE_MIN, GRAPHIQUES, graphiquesDe, INDICATEURS, indicateursDe, LIBELLES_AXES, type ChoixFiltres, type Filtres, type Graphique, type Indicateur } from "../donnees/filtres";

const CHAMP = "mt-1 block h-10 w-full rounded-lg border border-bord-champ bg-fond px-3 text-sm text-texte";
const ICONES: Record<Graphique, LucideIcon> = { barres: ChartBar, donut: ChartPie, courbe: ChartArea, pyramide: Triangle };

/**
 * Filtres, puis indicateur et type de graphique de l'analyse des effectifs : chaque choix réécrit l'adresse, d'où la page est recalculée
 * par le serveur. `children` : indicateurs par thème, placés entre les deux. `analyse` : catégorie « Effectifs » affichée. `equipe` : manager limité à son équipe directe.
 */
export function Commandes({ filtres: f, choix, aujourdhui, equipe, analyse, children }: { filtres: Filtres; choix: ChoixFiltres; aujourdhui: string; equipe: boolean; analyse: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const chemin = usePathname();
  const adresse = useSearchParams();
  const [enCours, demarrer] = useTransition();

  /** Valeur vide : paramètre retiré de l'adresse. */
  const changer = (valeurs: Record<string, string>) => {
    const p = new URLSearchParams(adresse);
    p.set("onglet", "tableau");
    for (const [k, v] of Object.entries(valeurs)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    demarrer(() => router.push(`${chemin}?${p}`, { scroll: false }));
  };
  const changerIndicateur = (i: Indicateur) => changer({ indicateur: i, graphique: graphiquesDe(i).includes(f.graphique) ? f.graphique : "" });
  // Date en cours de frappe (« 0002 ») ou hors bornes : attendue, pas encore appliquée.
  const changerDate = (cle: "du" | "au") => (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.validity.valid) changer({ [cle]: e.target.value });
  };
  const filtree = [...AXES, "du", "au"].some((k) => adresse.get(k));

  return (
    <div className="space-y-4" aria-busy={enCours}>
      <section aria-label="Filtres" data-tour="vue-globale-tableau-filtres" className="flex flex-wrap items-end gap-3 rounded-2xl border border-bord bg-surface p-5">
        {AXES.map((a) => (
          <label key={a} className="min-w-36 flex-1 text-xs font-medium text-texte-2">
            {LIBELLES_AXES[a]}
            <select className={CHAMP} value={f[a] ?? ""} onChange={(e) => changer({ [a]: e.target.value })}>
              <option value="">Tous</option>
              {choix[a].map((c) => (
                <option key={c.valeur} value={c.valeur}>{c.libelle}</option>
              ))}
            </select>
          </label>
        ))}
        {/* Clé : le champ reprend la date appliquée après un retour en arrière du navigateur. */}
        <label className="min-w-36 flex-1 text-xs font-medium text-texte-2">
          Du
          <input key={f.du} type="date" className={CHAMP} defaultValue={f.du} min={DATE_MIN} max={f.au} onChange={changerDate("du")} />
        </label>
        <label className="min-w-36 flex-1 text-xs font-medium text-texte-2">
          Au
          <input key={f.au} type="date" className={CHAMP} defaultValue={f.au} min={DATE_MIN} max={aujourdhui} onChange={changerDate("au")} />
        </label>
        {filtree && (
          <button type="button" className="h-10 text-sm text-accent hover:underline" onClick={() => changer({ service: "", contrat: "", categorie: "", site: "", du: "", au: "" })}>
            Effacer les filtres
          </button>
        )}
      </section>

      {children}

      {analyse && <section aria-labelledby="titre-indicateur" data-tour="vue-globale-tableau-indicateur" className="rounded-2xl border border-bord bg-surface p-5">
        <div className="mb-3 flex items-center gap-2">
          <h2 id="titre-indicateur" className="font-titre text-xl font-semibold">Analyse des effectifs</h2>
          {enCours && <LoaderCircle size={18} className="animate-spin text-texte-2" aria-label="Mise à jour" />}
        </div>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <label className="min-w-0 flex-1 basis-72 text-xs font-medium text-texte-2">
            Indicateur à afficher
            <select className={CHAMP} value={f.indicateur} onChange={(e) => changerIndicateur(e.target.value as Indicateur)}>
              {indicateursDe(equipe).map((i) => (
                <option key={i} value={i}>{INDICATEURS[i].libelle}</option>
              ))}
            </select>
          </label>
          <div role="group" aria-label="Type de graphique">
            <p className="text-xs font-medium text-texte-2">Type de graphique</p>
            <div className="mt-1 flex flex-wrap gap-1 rounded-xl border border-bord-champ p-1">
              {graphiquesDe(f.indicateur).map((g) => {
                const Icone = ICONES[g];
                return (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={f.graphique === g}
                    onClick={() => changer({ graphique: g })}
                    className={`inline-flex h-8 items-center gap-2 rounded-lg px-3 text-sm ${f.graphique === g ? "bg-accent/15 font-medium text-accent" : "text-texte-2 hover:bg-surface-2 hover:text-texte"}`}
                  >
                    <Icone size={16} aria-hidden="true" /> {GRAPHIQUES[g]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>}
    </div>
  );
}
