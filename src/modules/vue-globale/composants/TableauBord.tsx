import { Suspense } from "react";
import { ChartColumn } from "lucide-react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { BoutonClasseur } from "@/workflows/briques-adp";
import { preparerCsv, preparerExcel, preparerPdf } from "../donnees/actionsExports";
import { afficherCellule, type Tableau } from "../donnees/calculs";
import { filtresEnClair, LIBELLES_AXES, versParametres, type Axe, type Parametres } from "../donnees/filtres";
import { lireTableauBord } from "../donnees/tableauBord";
import { kpisDe, lireKpis, lireThemes } from "../donnees/themes";
import { BoutonsExport } from "./BoutonsExport";
import { BOUTON_EXPORT_PRINCIPAL, ZONE_GRAPHIQUES } from "./styles";
import { ChoixKpis } from "./ChoixKpis";
import { Commandes } from "./Commandes";
import { Barres, Donut, GraphiqueCourbe, GraphiquePyramide } from "./Graphiques";
import { Chiffres, Themes } from "./Themes";

const NOMS: Record<string, string> = { ...LIBELLES_AXES, indicateur: "Indicateur", graphique: "Type de graphique", du: "Du", au: "Au", themes: "Catégories", kpi: "Indicateurs cochés" };

/**
 * Onglet « Tableau de bord » : tout vient de l'adresse, relue et contrôlée par le serveur (RH et directeurs : toute l'entreprise ; manager :
 * son équipe directe). Filtres, indicateurs des catégories affichées (`themes`), puis, avec la catégorie « Effectifs », analyse détaillée des effectifs, seule reprise dans les exports. `complet` : compte RH, qui a aussi accès à l'ADP.
 */
export async function TableauBord({ parametres, complet }: { parametres: Parametres & { themes?: string | string[]; kpi?: string | string[] }; complet: boolean }) {
  const { equipe, filtres: f, ignores: filtresIgnores, choix, resultat: r, aujourdhui, effectifs } = await lireTableauBord(parametres);
  const { valeurs: kpis, ignore } = lireKpis(parametres.kpi, equipe !== null);
  const { valeurs: themes, ignore: themesIgnores } = lireThemes(parametres.themes, equipe !== null);
  const ignores = [...filtresIgnores, ...(themesIgnores ? ["themes"] : []), ...(ignore ? ["kpi"] : [])];
  const affiches = kpis.filter((k) => themes.some((t) => kpisDe(t, equipe !== null).some((o) => o.valeur === k)));
  const analyse = themes.includes("effectifs");
  const exports = versParametres(f);
  return (
    <div className="space-y-4">
      {equipe !== null && <p className="text-sm text-texte-2">Votre équipe directe uniquement : les salariés dont vous êtes le manager.</p>}
      <Commandes filtres={f} choix={choix} aujourdhui={aujourdhui} equipe={equipe !== null} analyse={analyse}>
        <ChoixKpis themes={themes} kpis={kpis} equipe={equipe !== null} />
        <Suspense fallback={<ChargementContenu />}>
          <Themes kpis={affiches} effectifs={effectifs(affiches)} periode={{ du: f.du, au: f.au }} lienEffectifs={complet ? "/administration" : null} equipe={equipe} />
        </Suspense>
      </Commandes>
      {ignores.length > 0 && (
        <p role="status" className="text-sm text-alerte">
          Valeur inconnue dans l&apos;adresse, ignorée : {ignores.map((k) => NOMS[k as Axe] ?? k).join(", ")}.
        </p>
      )}
      {!analyse ? null : r.vide ? (
        <div className="rounded-2xl border border-dashed border-bord bg-surface px-6 py-14 text-center">
          <ChartColumn size={28} className="mx-auto mb-3 text-texte-2" aria-hidden="true" />
          <p className="font-medium">{r.vide}</p>
          <p className="mt-1 text-sm text-texte-2">Élargissez les filtres ou changez la date.</p>
        </div>
      ) : (
        <>
          <Chiffres chiffres={r.chiffres} repere="vue-globale-tableau-chiffres" />
          <section aria-label="Graphique et données" className="rounded-2xl border border-bord bg-surface p-5">
            <div data-tour="vue-globale-tableau-exports" className="mb-5 flex flex-wrap items-center gap-2">
              <p className="min-w-60 flex-1 text-xs text-texte-2">
                {filtresEnClair(f, choix)
                  .filter(([, v]) => v !== "Tous")
                  .map(([a, v]) => `${a} : ${v}`)
                  .join(" · ")}
              </p>
              <span className="text-xs font-medium text-texte-2">Exporter</span>
              <BoutonClasseur preparer={preparerExcel.bind(null, exports)} className={BOUTON_EXPORT_PRINCIPAL} />
              <BoutonsExport csv={preparerCsv.bind(null, exports)} pdf={preparerPdf.bind(null, exports)} graphiques={ZONE_GRAPHIQUES} />
            </div>
            <div className="space-y-8">
              <div id={ZONE_GRAPHIQUES} data-tour="vue-globale-tableau-graphique" className="space-y-8">
                {r.repartitions.map((x) => (f.graphique === "donut" ? <Donut key={x.titre} r={x} /> : <Barres key={x.titre} r={x} />))}
                {r.pyramide && <GraphiquePyramide p={r.pyramide} />}
                {r.courbe && <GraphiqueCourbe c={r.courbe} />}
              </div>
              {r.tableaux.map((t) => (
                <TableauDonnees key={t.titre} t={t} />
              ))}
            </div>
            {r.notes.map((n) => (
              <p key={n} className="mt-4 text-xs text-texte-2">{n}</p>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

function TableauDonnees({ t }: { t: Tableau }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-bord">
      <table className="w-full text-left text-sm">
        <caption className="border-b border-bord px-4 py-2.5 text-left font-medium">{t.titre}</caption>
        <thead className="border-b border-bord text-xs text-texte-2">
          <tr>
            {t.colonnes.map((c) => (
              <th key={c.libelle} scope="col" className={`px-4 py-2 font-medium ${c.format === "texte" ? "" : "text-right"}`}>{c.libelle}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-bord">
          {t.lignes.map((l) => (
            <tr key={String(l[0])} className={l[0] === "Total" ? "font-medium" : ""}>
              {l.map((v, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="px-4 py-2 font-[inherit]">{v}</th>
                ) : (
                  <td key={i} className="px-4 py-2 text-right tabular-nums">{afficherCellule(v, t.colonnes[i].format)}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
