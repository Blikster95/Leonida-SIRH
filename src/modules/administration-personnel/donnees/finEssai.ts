import "server-only";
import type { PoolClient } from "pg";
import { finEssaiPrevue, finEssaiRenouvelee, type Report } from "./reglesContrat";

/** Report au premier jour ouvré (calendrier de la GTA), la date elle-même comprise. `client` : dans la transaction de l'appelant. */
export async function lireReport(client?: PoolClient): Promise<Report> {
  const { lireFermetures, prochainJourOuvre, versFermetures } = await import("@/workflows/jours-ouvres");
  const fermetures = versFermetures(await lireFermetures(client));
  return (iso) => prochainJourOuvre(iso, fermetures);
}

/** Fins d'essai prévue et renouvelée d'un contrat en cours de saisie, telles qu'elles seront enregistrées. L'appelant vérifie les droits. */
export async function calculerFinEssai(v: Parameters<typeof finEssaiPrevue>[0]) {
  const reporter = await lireReport();
  return { prevue: finEssaiPrevue(v, reporter), renouvelee: finEssaiRenouvelee(v, reporter) };
}
