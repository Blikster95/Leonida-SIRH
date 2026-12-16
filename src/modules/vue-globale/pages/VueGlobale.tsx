import type { Metadata } from "next";
import { FileDown, FileUp, Hourglass } from "lucide-react";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { ImportMasseSection } from "@/workflows/briques-adp";
import { exigerAccesVueGlobale } from "../donnees/droits";

export const metadata: Metadata = { title: "Vue globale" };

const VUE_GLOBALE = "/vue-globale";
const ONGLETS = [
  { cle: "import", libelle: "Import en masse", href: VUE_GLOBALE, icone: FileUp },
  { cle: "export", libelle: "Export de données", href: `${VUE_GLOBALE}?onglet=export`, icone: FileDown },
] as const;

/**
 * Brique « Vue globale » (service RH et RH_ADMIN) : Import / Export des données salariés. « Import en masse » par défaut
 * (`?onglet=export` : exports). L'import (matrice, contrôle à blanc, import partiel) reste servi par le module ADP.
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
        {onglet === "import" ? (
          <ImportMasseSection />
        ) : (
          <div className="rounded-2xl border border-bord bg-surface px-6 py-16 text-center">
            <Hourglass size={32} className="mx-auto text-texte-2" aria-hidden="true" />
            <p className="mt-3 font-titre text-base font-medium">Bientôt disponible — Exports PDF/Excel</p>
            <p className="mt-1 text-sm text-texte-2">Cet espace accueillera les exports des données salariés.</p>
          </div>
        )}
      </div>
    </div>
  );
}
