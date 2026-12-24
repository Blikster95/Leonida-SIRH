import type { Metadata } from "next";
import { Suspense } from "react";
import { ChartColumn, FileDown, FileUp } from "lucide-react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { ExportMasseSection, ImportMasseSection } from "@/workflows/briques-adp";
import { TableauBord } from "../composants/TableauBord";
import { accesImportExport, exigerAccesVueGlobale } from "../donnees/droits";
import { VUE_GLOBALE, type Parametres } from "../donnees/filtres";

export const metadata: Metadata = { title: "Vue globale" };

const TABLEAU = { cle: "tableau", libelle: "Tableau de bord", href: `${VUE_GLOBALE}?onglet=tableau`, icone: ChartColumn };
const ONGLETS = [
  { cle: "import", libelle: "Import en masse", href: VUE_GLOBALE, icone: FileUp },
  { cle: "export", libelle: "Export de données", href: `${VUE_GLOBALE}?onglet=export`, icone: FileDown },
  TABLEAU,
];

/**
 * Brique « Vue globale ». Service RH et RH_ADMIN : « Import en masse » par défaut, `?onglet=export` (tous deux servis par le module
 * ADP, avec la même configuration de colonnes) et `?onglet=tableau` (tableau de bord RH, filtres dans l'adresse).
 * Directeurs : le tableau de bord seul, quel que soit l'onglet demandé.
 */
export default async function VueGlobale({ searchParams }: { searchParams: Promise<Parametres & { onglet?: string }> }) {
  const u = await exigerAccesVueGlobale();
  const { onglet: demande, ...parametres } = await searchParams;
  const complet = accesImportExport(u);
  const onglet = !complet || demande === "tableau" ? "tableau" : demande === "export" ? "export" : "import";
  return (
    <div className="max-w-6xl">
      <h1 className="mb-1 font-titre text-2xl font-semibold">Vue globale</h1>
      <p className="mb-5 text-sm text-texte-2">
        {complet ? "Mise à jour collective des fiches salariés, exports de données et indicateurs RH" : "Indicateurs RH de l'entreprise"}
      </p>
      <OngletsHorizontaux onglets={complet ? ONGLETS : [TABLEAU]} actif={onglet} libelle="Rubriques de la vue globale" />
      <div className="pt-6">
        <Suspense key={onglet} fallback={<ChargementContenu />}>
          {onglet === "import" ? <ImportMasseSection /> : onglet === "export" ? <ExportMasseSection /> : <TableauBord parametres={parametres} />}
        </Suspense>
      </div>
    </div>
  );
}
