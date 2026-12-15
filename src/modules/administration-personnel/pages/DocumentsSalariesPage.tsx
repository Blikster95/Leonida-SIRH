import type { Metadata } from "next";
import { FileDocumentsSalaries } from "../composants/FileDocumentsSalaries";
import { exigerAccesContrats } from "../donnees/contrats";
import { lireFileDocuments } from "../donnees/documents";
import { lireReferentiels } from "../donnees/referentiels";

export const metadata: Metadata = { title: "Documents salariés" };

type Props = { searchParams: Promise<{ onglet?: string; page?: string; perimetre?: string }> };

/**
 * Onglet « Documents salariés » (service RH et RH_ADMIN) : file de validation des justificatifs des salariés dont
 * l'utilisateur est RH référent ou RRH référent. RH_ADMIN peut élargir à « Tous » (`?perimetre=tous`).
 */
export default async function DocumentsSalariesPage({ searchParams }: Props) {
  const u = await exigerAccesContrats();
  const p = await searchParams;
  const onglet = p.onglet === "termine" ? "TERMINE" : "EN_ATTENTE";
  const tous = u.role === "RH_ADMIN" && p.perimetre === "tous";
  const page = Number.parseInt(p.page ?? "1", 10);
  const file = await lireFileDocuments(u, onglet, Number.isSafeInteger(page) ? page : 1, tous);
  return (
    <>
      <h1 className="font-titre text-2xl font-semibold">Documents salariés</h1>
      <p className="mt-1 mb-6 text-sm text-texte-2">
        Justificatifs déposés par les salariés dont vous êtes RH référent ou RRH référent sur le contrat en vigueur.
      </p>
      <FileDocumentsSalaries
        key={`${onglet}-${tous}-${file.page}`}
        file={file}
        types={(await lireReferentiels()).documents}
        onglet={onglet}
        tous={tous}
        admin={u.role === "RH_ADMIN"}
        idConnecte={u.id}
      />
    </>
  );
}
