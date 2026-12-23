import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookOpenText, ChartColumn, FileCode2 } from "lucide-react";
import { exigerUtilisateur } from "@/core/auth/session";
import { OngletsHorizontaux } from "@/core/navigation/OngletsHorizontaux";
import { AVenir } from "../composants/AVenir";
import { MentionPedagogique } from "../composants/commun";
import { Preparation } from "../composants/Preparation";
import { ongletsPour } from "../donnees/droits";
import { lireEntreprise } from "../donnees/lecture";

export const metadata: Metadata = { title: "Paie" };

/**
 * Accueil du module Paie (`/paie`). RH / Admin : `?onglet=preparation` (par défaut, `&periode=2026-12`), `bulletins`,
 * `masse-salariale` et `dsn`. Autres profils : « Mes bulletins » seul. Un onglet non autorisé renvoie vers `/paie`.
 */
export default async function AccueilPaie({ searchParams }: { searchParams: Promise<{ onglet?: string; periode?: string }> }) {
  const u = await exigerUtilisateur();
  const params = await searchParams;
  const onglets = ongletsPour(u);
  const onglet = onglets.find((o) => o.cle === (params.onglet ?? onglets[0].cle))?.cle;
  if (!onglet) redirect("/paie");
  const entreprise = await lireEntreprise();

  return (
    <div className="max-w-7xl min-w-0">
      <header className="mb-4">
        <h1 className="mb-1 font-titre text-2xl font-semibold">Paie</h1>
        {entreprise && (
          <p className="text-sm text-texte-2">
            {entreprise.raisonSociale} · SIRET {entreprise.siret} · NAF {entreprise.codeNaf.split(" ")[0]} · {entreprise.convention}
          </p>
        )}
      </header>
      <OngletsHorizontaux onglets={onglets} actif={onglet} libelle="Rubriques du module Paie" />
      <div className="space-y-5 pt-5">
        <MentionPedagogique />
        {onglet === "preparation" && <Preparation periode={params.periode} />}
        {onglet === "bulletins" && (
          <AVenir icone={BookOpenText} titre="Aucun bulletin pour le moment" texte="Vos bulletins de paie s'afficheront ici, mois par mois, une fois la paie validée par les ressources humaines." />
        )}
        {onglet === "masse-salariale" && (
          <AVenir icone={ChartColumn} titre="Masse salariale" texte="Cet écran arrive avec un prochain lot : coût employeur, bruts et cotisations par mois et par service." />
        )}
        {onglet === "dsn" && (
          <AVenir icone={FileCode2} titre="DSN" texte="Cet écran arrive avec un prochain lot : génération d'un fichier DSN d'essai, sans aucun envoi aux organismes." />
        )}
      </div>
    </div>
  );
}
