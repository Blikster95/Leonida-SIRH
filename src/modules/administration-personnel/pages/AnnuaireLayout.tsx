import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Annuaire } from "../composants/Annuaire";
import { exigerUtilisateur } from "@/core/auth/session";
import { listerCollaborateurs } from "../donnees/collaborateurs";
import { MON_DOSSIER } from "../donnees/chemins";

export const metadata: Metadata = {
  title: { default: "Annuaire", template: "%s · Leonida SIRH" },
};

/** La liste vit dans le layout : recherche, filtres, tri et page survivent à l'ouverture d'un dossier. */
export default async function AnnuaireLayout({ children }: { children: React.ReactNode }) {
  const u = await exigerUtilisateur();
  if (u.role === "COLLABORATEUR") redirect(MON_DOSSIER);
  const collaborateurs = await listerCollaborateurs();
  return (
    <>
      <h1 className="font-titre text-2xl font-semibold">Annuaire</h1>
      <p className="mt-1 mb-6 text-sm text-texte-2">
        {u.role === "RH_ADMIN" ? "Dossiers de tous les salariés" : "Votre dossier et ceux de votre équipe directe"}
      </p>
      <Annuaire collaborateurs={collaborateurs} />
      {children}
    </>
  );
}
