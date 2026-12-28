import type { Metadata } from "next";
import { Suspense } from "react";
import { ChargementContenu } from "@/core/navigation/Chargement";
import { aujourdhuiParis, idPositif } from "@/core/outils";
import { IntegrationIndisponible } from "../composants/Integration";
import { IntegrationEntretiens } from "../composants/IntegrationEntretiens";
import { exigerManagerDirect, integrationMigree, lireEntretiensEquipe } from "../donnees/integration";

export const metadata: Metadata = { title: "Entretiens de période d'essai" };

/**
 * Entretiens de période d'essai à valider par le manager (`/parcours/entretiens`, `?entretien=<id>` depuis une notification) : ses
 * subordonnés directs seulement. Page à part du module, réservé au service RH ; elle s'ouvre par la notification, le planning ou la recherche.
 */
export default async function EntretiensEquipe({ searchParams }: { searchParams: Promise<{ entretien?: string | string[] }> }) {
  await exigerManagerDirect();
  const { entretien } = await searchParams;
  return (
    <div className="max-w-3xl">
      <header className="mb-6">
        <h1 className="mb-1 font-titre text-2xl font-semibold">Entretiens de période d&apos;essai</h1>
        <p className="text-sm text-texte-2">Validez la date proposée ou choisissez-en une autre. Le rendez-vous entre alors dans le planning du salarié, et le service RH est prévenu.</p>
      </header>
      <Suspense fallback={<ChargementContenu />}>
        <Liste vise={idPositif(entretien)} />
      </Suspense>
    </div>
  );
}

async function Liste({ vise }: { vise: number | null }) {
  if (!(await integrationMigree())) return <IntegrationIndisponible />;
  return <IntegrationEntretiens entretiens={await lireEntretiensEquipe()} aujourdhui={aujourdhuiParis()} vise={vise} />;
}
