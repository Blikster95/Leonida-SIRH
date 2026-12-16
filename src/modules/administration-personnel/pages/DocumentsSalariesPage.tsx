import { redirect } from "next/navigation";
import { FileDocumentsSalaries } from "../composants/FileDocumentsSalaries";
import { exigerAccesContrats } from "../donnees/contrats";
import { lireFileDocuments } from "../donnees/documents";
import { lireReferentiels } from "../donnees/referentiels";
import { FILE_DOCUMENTS } from "../donnees/reglesDocuments";

type Params = { onglet?: string; page?: string; perimetre?: string };
type Props = { searchParams: Promise<Params> };

/**
 * « Suivi document » de la brique Communication (service RH et RH_ADMIN) : file de validation des justificatifs des
 * salariés dont l'utilisateur est RH référent ou RRH référent. RH_ADMIN peut élargir à « Tous » (`?perimetre=tous`).
 */
export async function SuiviDocuments({ searchParams }: Props) {
  const u = await exigerAccesContrats();
  const p = await searchParams;
  const onglet = p.onglet === "termine" ? "TERMINE" : "EN_ATTENTE";
  const tous = u.role === "RH_ADMIN" && p.perimetre === "tous";
  const page = Number.parseInt(p.page ?? "1", 10);
  const file = await lireFileDocuments(u, onglet, Number.isSafeInteger(page) ? page : 1, tous);
  return (
    <>
      <p className="mb-6 text-sm text-texte-2">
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

/** Ancienne adresse « /administration/documents-salaries » : même file, dans Communication (filtres conservés). */
export async function VersDocumentsSalaries({ searchParams }: Props) {
  const p = await searchParams;
  const q = new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => typeof e[1] === "string"));
  redirect(q.size ? `${FILE_DOCUMENTS}?${q}` : FILE_DOCUMENTS);
}
