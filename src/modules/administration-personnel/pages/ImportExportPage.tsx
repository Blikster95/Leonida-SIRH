import type { Metadata } from "next";
import Link from "next/link";
import { FileDown, FileUp, Hourglass } from "lucide-react";
import { ImportMasse } from "../composants/ImportMasse";
import { IMPORT_EXPORT } from "../donnees/chemins";
import { exigerAccesContrats } from "../donnees/contrats";

export const metadata: Metadata = { title: "Import / Export" };

type Props = { searchParams: Promise<{ onglet?: string }> };

const ONGLETS = [
  { cle: "import", libelle: "Import en masse", icone: FileUp, href: IMPORT_EXPORT },
  { cle: "export", libelle: "Export de données", icone: FileDown, href: `${IMPORT_EXPORT}?onglet=export` },
] as const;

/**
 * Onglet « Import / Export » (service RH et RH_ADMIN) : « Import en masse » par défaut (`?onglet=export` : exports).
 * Les Server Actions de l'import revérifient elles-mêmes ce droit.
 */
export default async function ImportExportPage({ searchParams }: Props) {
  await exigerAccesContrats();
  const onglet = (await searchParams).onglet === "export" ? "export" : "import";
  return (
    <>
      <h1 className="font-titre text-2xl font-semibold">Import / Export</h1>
      <p className="mt-1 mb-6 text-sm text-texte-2">
        Mise à jour collective des fiches salariés par fichier Excel, et exports de données.
      </p>
      <div role="tablist" aria-label="Import / Export" className="mb-6 flex border-b border-bord">
        {ONGLETS.map((o) => (
          <Link
            key={o.cle}
            href={o.href}
            role="tab"
            aria-selected={onglet === o.cle}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm ${
              onglet === o.cle ? "border-accent font-medium text-accent" : "border-transparent text-texte-2 hover:text-texte"
            }`}
          >
            <o.icone size={16} aria-hidden="true" /> {o.libelle}
          </Link>
        ))}
      </div>
      {onglet === "import" ? (
        <ImportMasse />
      ) : (
        <div className="rounded-2xl border border-bord bg-surface px-6 py-16 text-center">
          <Hourglass size={32} className="mx-auto text-texte-2" aria-hidden="true" />
          <p className="mt-3 font-titre text-base font-medium">Bientôt disponible — Exports PDF/Excel</p>
          <p className="mt-1 text-sm text-texte-2">Cet espace accueillera les exports des données salariés.</p>
        </div>
      )}
    </>
  );
}
