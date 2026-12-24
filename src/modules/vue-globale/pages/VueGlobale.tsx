import type { Metadata } from "next";
import { Suspense } from "react";
import { FileDown, FileUp } from "lucide-react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { ExportMasseSection, ImportMasseSection } from "@/workflows/briques-adp";
import { exigerAccesVueGlobale } from "../donnees/droits";

export const metadata: Metadata = { title: "Vue globale" };

const VUE_GLOBALE = "/vue-globale";
const ONGLETS = [
  { cle: "import", libelle: "Import en masse", href: VUE_GLOBALE, icone: FileUp },
  { cle: "export", libelle: "Export de données", href: `${VUE_GLOBALE}?onglet=export`, icone: FileDown },
] as const;

/**
 * Brique « Vue globale » (service RH et RH_ADMIN) : Import / Export des données salariés. « Import en masse » par défaut
 * (`?onglet=export` : export à la carte). Les deux sont servis par le module ADP, avec la même configuration de colonnes.
 */
export default async function VueGlobale({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  await exigerAccesVueGlobale();
  const onglet = (await searchParams).onglet === "export" ? "export" : "import";
  return (
    <div className="max-w-6xl">
      <h1 className="mb-1 font-titre text-2xl font-semibold">Vue globale</h1>
      <p className="mb-5 text-sm text-texte-2">Import / Export : mise à jour collective des fiches salariés par fichier Excel, et exports de données</p>
      <OngletsHorizontaux onglets={ONGLETS} actif={onglet} libelle="Import / Export" />
      <div className="pt-6">
        <Suspense key={onglet} fallback={<ChargementContenu />}>
          {onglet === "import" ? <ImportMasseSection /> : <ExportMasseSection />}
        </Suspense>
      </div>
    </div>
  );
}
