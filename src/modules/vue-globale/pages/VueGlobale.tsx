import type { Metadata } from "next";
import { Suspense } from "react";
import { FileDown, FileUp } from "lucide-react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { ChargementModule } from "@/core/navigation/ChargementModule";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { ExportMasseSection, ImportMasseSection } from "@/workflows/briques-adp";
import { exigerAccesVueGlobale } from "../donnees/droits";

export const metadata: Metadata = { title: "Vue globale" };

const VUE_GLOBALE = "/vue-globale";
const ONGLETS = [
  { cle: "import", libelle: "Import en masse", href: VUE_GLOBALE, icone: FileUp },
  { cle: "export", libelle: "Export de données", href: `${VUE_GLOBALE}?onglet=export`, icone: FileDown },
] as const;

const TITRE = "Vue globale";
const SOUS_TITRE = "Import / Export : mise à jour collective des fiches salariés par fichier Excel, et exports de données";

/** Squelette du module (`loading.tsx`) : titre et onglets réels, identiques pour tous les profils autorisés. */
export function ChargementVueGlobale() {
  return <ChargementModule titre={TITRE} sousTitre={SOUS_TITRE} onglets={ONGLETS.map(({ cle, libelle, icone: Icone }) => ({ cle, libelle, icone: <Icone size={16} aria-hidden="true" /> }))} />;
}

/**
 * Brique « Vue globale » (service RH et RH_ADMIN) : Import / Export des données salariés. « Import en masse » par défaut
 * (`?onglet=export` : export à la carte). Les deux sont servis par le module ADP, avec la même configuration de colonnes.
 */
export default async function VueGlobale({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  await exigerAccesVueGlobale();
  const onglet = (await searchParams).onglet === "export" ? "export" : "import";
  return (
    <div className="max-w-6xl">
      <h1 className="mb-1 font-titre text-2xl font-semibold">{TITRE}</h1>
      <p className="mb-5 text-sm text-texte-2">{SOUS_TITRE}</p>
      <OngletsHorizontaux onglets={ONGLETS} actif={onglet} libelle="Import / Export" />
      <div className="pt-6">
        <Suspense key={onglet} fallback={<ChargementContenu />}>
          {onglet === "import" ? <ImportMasseSection /> : <ExportMasseSection />}
        </Suspense>
      </div>
    </div>
  );
}
