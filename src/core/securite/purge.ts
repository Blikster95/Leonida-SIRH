import "server-only";
import { enTransaction } from "@/core/db";
import { logSecurityEvent } from "./journal";

/** Fonctions SQL de fin de conservation (migration 0048) ; chacune renvoie le nombre de dossiers traités. */
const PURGES = {
  cooptations: "public.recrutement_anonymiser_cooptations()",
  candidatures: "public.recrutement_anonymiser_candidatures()",
  salaries: "public.adp_purger_dossiers_expires()",
} as const;

/**
 * Applique les durées de conservation demandées et inscrit `RGPD_PURGE` au journal, dans la même transaction : pas de purge
 * sans trace. Utilisable après la réponse (`after`) : aucune donnée de la requête n'est lue. Rien n'est journalisé si rien n'était échu. Seuls des nombres sont écrits, jamais une identité.
 */
export async function purgerEtTracer(...perimetres: (keyof typeof PURGES)[]): Promise<number> {
  return enTransaction(async (client) => {
    const { rows } = await client.query<Record<string, number>>(`select ${perimetres.map((p) => `${PURGES[p]} as ${p}`).join(", ")}`);
    const total = perimetres.reduce((n, p) => n + rows[0][p], 0);
    if (total) await logSecurityEvent({ action: "RGPD_PURGE", acteur: null, automatique: true, ressource: { type: "conservation" }, metadata: rows[0] }, client);
    return total;
  });
}
