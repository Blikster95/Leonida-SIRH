import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { exigerUtilisateur } from "@/core/auth/session";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { MentionPedagogique } from "../composants/commun";
import { Dsn } from "../composants/Dsn";
import { MasseSalariale } from "../composants/MasseSalariale";
import { MesBulletins } from "../composants/MesBulletins";
import { Preparation } from "../composants/Preparation";
import { VisiteGuidee } from "../composants/VisiteGuidee";
import { ongletsPour } from "../donnees/droits";
import { construireVisite } from "../donnees/fichesUtilisation";
import { lireEntreprise } from "../donnees/lecture";

export const metadata: Metadata = { title: "Paie" };

/**
 * Accueil du module Paie (`/paie`). RH / Admin : `?onglet=preparation` (par défaut, `&periode=2026-12`), `bulletins`
 * (`&salarie=<matricule>|tous&mois=2026-12`), `masse-salariale`
 * (`&periode=2026-12`, ou `2026` pour le cumul annuel, `&service=IT&contrat=CDI`) et `dsn` (`&periode=2026-12`). Autres profils : « Mes bulletins » seul. Un onglet non autorisé renvoie vers `/paie`.
 */
export default async function AccueilPaie({ searchParams }: { searchParams: Promise<{ onglet?: string; periode?: string; salarie?: string; mois?: string; service?: string; contrat?: string }> }) {
  const u = await exigerUtilisateur();
  const params = await searchParams;
  const onglets = ongletsPour(u);
  const onglet = onglets.find((o) => o.cle === (params.onglet ?? onglets[0].cle))?.cle;
  if (!onglet) redirect("/paie");
  const entreprise = await lireEntreprise();

  return (
    <div className="max-w-7xl min-w-0">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="mb-1 font-titre text-2xl font-semibold">Paie</h1>
          {entreprise && (
            <p className="text-sm text-texte-2">
              {entreprise.raisonSociale} · SIRET {entreprise.siret} · NAF {entreprise.codeNaf.split(" ")[0]} · {entreprise.convention}
            </p>
          )}
        </div>
        <VisiteGuidee etapes={construireVisite(u.role, onglets.map((o) => o.cle))} ongletParDefaut={onglets[0].cle} />
      </header>
      <div data-tour="paie-onglets">
        <OngletsHorizontaux onglets={onglets} actif={onglet} libelle="Rubriques du module Paie" />
      </div>
      <div className="space-y-5 pt-5">
        <div data-tour="paie-mention">
          <MentionPedagogique />
        </div>
        <Suspense key={onglet} fallback={<ChargementContenu />}>
          {onglet === "preparation" && <Preparation periode={params.periode} />}
          {onglet === "bulletins" && <MesBulletins u={u} salarie={params.salarie} mois={params.mois} />}
          {onglet === "masse-salariale" && <MasseSalariale periode={params.periode} service={params.service} contrat={params.contrat} />}
          {onglet === "dsn" && <Dsn periode={params.periode} />}
        </Suspense>
      </div>
    </div>
  );
}
