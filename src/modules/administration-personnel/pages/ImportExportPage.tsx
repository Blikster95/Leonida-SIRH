import { redirect } from "next/navigation";
import { ExportMasse, ImportMasse } from "../composants/aLaDemande";
import { VUE_GLOBALE } from "../donnees/chemins";
import { exigerAccesContrats, listerAnneesExport, listerSalariesExport } from "../donnees/contrats";

/**
 * Import en masse des fiches salariés (service RH et RH_ADMIN), affiché dans la brique « Vue globale » :
 * matrice .xlsx, contrôle à blanc ligne par ligne, import partiel et récapitulatif des erreurs.
 * Les Server Actions de l'import revérifient elles-mêmes ce droit.
 */
export async function ImportMasseSection() {
  await exigerAccesContrats();
  return <ImportMasse />;
}

/** Export en masse (service RH et RH_ADMIN), dans la même brique : colonnes de la même configuration, salariés au choix. */
export async function ExportMasseSection() {
  await exigerAccesContrats();
  const [salaries, annees] = await Promise.all([listerSalariesExport(), listerAnneesExport()]);
  return <ExportMasse salaries={salaries} annees={annees} />;
}

/** Ancienne adresse « /administration/import-export » : renvoi vers la brique « Vue globale ». */
export async function VersImportExport({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  redirect((await searchParams).onglet === "export" ? `${VUE_GLOBALE}?onglet=export` : VUE_GLOBALE);
}
