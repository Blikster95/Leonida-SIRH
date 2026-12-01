import type { Metadata } from "next";
import { connection } from "next/server";
import { Annuaire } from "@/components/Annuaire";
import { listerCollaborateurs } from "@/lib/collaborateurs";

export const metadata: Metadata = {
  title: { default: "Annuaire", template: "%s · Leonida SIRH" },
};

/** La liste vit dans le layout : recherche et filtres survivent à l'ouverture d'un dossier. */
export default async function AnnuaireLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const collaborateurs = await listerCollaborateurs();
  return (
    <>
      <h1 className="mb-6 font-titre text-2xl font-semibold text-balance">Annuaire & Dossiers Salariés</h1>
      <Annuaire collaborateurs={collaborateurs} />
      {children}
    </>
  );
}
