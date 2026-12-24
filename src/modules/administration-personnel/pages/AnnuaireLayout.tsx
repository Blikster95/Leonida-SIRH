import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Annuaire } from "../composants/aLaDemande";
import { VisiteGuidee } from "../composants/VisiteGuidee";
import { exigerUtilisateur } from "@/core/auth/session";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { listerCollaborateurs } from "../donnees/collaborateurs";
import { MON_DOSSIER } from "../donnees/chemins";
import { construireVisite } from "../donnees/fichesUtilisation";

export const metadata: Metadata = {
  title: { default: "Annuaire", template: "%s · Leonida SIRH" },
};

/** La liste vit dans le layout : recherche, filtres, tri et page survivent à l'ouverture d'un dossier. */
export default async function AnnuaireLayout({ children }: { children: React.ReactNode }) {
  const u = await exigerUtilisateur();
  if (u.role === "COLLABORATEUR") redirect(MON_DOSSIER);
  return (
    <>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="font-titre text-2xl font-semibold">Annuaire</h1>
          <p className="mt-1 text-sm text-texte-2">
            {u.role === "RH_ADMIN" ? "Dossiers de tous les salariés" : "Votre dossier et ceux de votre équipe directe"}
          </p>
        </div>
        <VisiteGuidee etapes={construireVisite("annuaire", u.role, u.code_service)} page="annuaire" adresses={{}} />
      </header>
      {/* Un `loading.tsx` ne couvre pas le layout de son dossier : la liste a son propre squelette. */}
      <Suspense fallback={<ChargementContenu />}>
        <Liste />
      </Suspense>
      {children}
    </>
  );
}

async function Liste() {
  return <Annuaire collaborateurs={await listerCollaborateurs()} />;
}
