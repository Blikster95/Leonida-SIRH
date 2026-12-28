import type { Metadata } from "next";
import { Suspense } from "react";
import { ChartColumn, FileDown, FileUp, TableProperties } from "lucide-react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { ChargementModule } from "@/core/navigation/ChargementModule";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { ExportMasseSection, ImportMasseSection } from "@/workflows/briques-adp";
import { Recapitulatif } from "../composants/Recapitulatif";
import { TableauBord } from "../composants/TableauBord";
import { VisiteGuidee } from "../composants/VisiteGuidee";
import { accesImportExport, exigerAccesVueGlobale } from "../donnees/droits";
import { construireVisite } from "../donnees/fichesUtilisation";
import { VUE_GLOBALE, type Parametres } from "../donnees/filtres";
import { adresseRecapitulatif, ONGLET_RECAPITULATIF, type ParametresRecapitulatif } from "../donnees/selectionRecapitulatif";

export const metadata: Metadata = { title: "Vue globale" };

const TABLEAU = { cle: "tableau", libelle: "Tableau de bord", href: `${VUE_GLOBALE}?onglet=tableau`, icone: ChartColumn };
const ONGLETS = [
  { cle: "import", libelle: "Import en masse", href: VUE_GLOBALE, icone: FileUp },
  { cle: "export", libelle: "Export de données", href: `${VUE_GLOBALE}?onglet=export`, icone: FileDown },
  { cle: ONGLET_RECAPITULATIF, libelle: "Récapitulatif mensuel", href: adresseRecapitulatif({}), icone: TableProperties },
  TABLEAU,
];

const TITRE = "Vue globale";

/**
 * Squelette du module (`loading.tsx`), affiché avant la lecture des droits : les directeurs n'ont que le tableau de bord, donc aucun
 * onglet n'y est nommé (surtout pas Import, Export et Récapitulatif mensuel). Le sous-titre dépend aussi du profil.
 */
export const ChargementVueGlobale = () => <ChargementModule titre={TITRE} onglets={4} />;

/**
 * Brique « Vue globale ». Service RH et RH_ADMIN : « Import en masse » par défaut, `?onglet=export` (tous deux servis par le module
 * ADP, avec la même configuration de colonnes), `?onglet=recapitulatif` (variables du mois, calculées par la GTA) et `?onglet=tableau` (tableau de bord RH, filtres et indicateurs cochés dans l'adresse).
 * Directeurs : le tableau de bord seul, quel que soit l'onglet demandé.
 */
export default async function VueGlobale({ searchParams }: { searchParams: Promise<Parametres & ParametresRecapitulatif & { onglet?: string; kpi?: string | string[] }> }) {
  const u = await exigerAccesVueGlobale();
  const { onglet: demande, ...parametres } = await searchParams;
  const complet = accesImportExport(u);
  const onglet = !complet || demande === "tableau" ? "tableau" : demande === "export" || demande === ONGLET_RECAPITULATIF ? demande : "import";
  return (
    <div className="max-w-6xl">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="mb-1 font-titre text-2xl font-semibold">{TITRE}</h1>
          <p className="text-sm text-texte-2">
            {complet ? "Mise à jour collective des fiches salariés, exports de données, récapitulatif mensuel et indicateurs RH" : "Indicateurs RH de l'entreprise"}
          </p>
        </div>
        <VisiteGuidee etapes={construireVisite(complet)} ecran={onglet} />
      </header>
      <div data-tour="vue-globale-onglets">
        <OngletsHorizontaux onglets={complet ? ONGLETS : [TABLEAU]} actif={onglet} libelle="Rubriques de la vue globale" />
      </div>
      <div className="pt-6">
        <Suspense key={onglet} fallback={<ChargementContenu />}>
          {onglet === "import" && <ImportMasseSection />}
          {onglet === "export" && <ExportMasseSection />}
          {onglet === ONGLET_RECAPITULATIF && <Recapitulatif parametres={parametres} />}
          {onglet === "tableau" && <TableauBord parametres={parametres} complet={complet} />}
        </Suspense>
      </div>
    </div>
  );
}
