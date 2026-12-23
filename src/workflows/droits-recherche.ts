import "server-only";
import type { DroitModule } from "@/core/navigation/commandes";
import { utilisateurCourant } from "@/core/auth/session";
import { droitsRechercheFormation } from "@/modules/formation";
import { droitsRechercheRecrutement } from "@/modules/recrutement";

const SANS_CACHE = { headers: { "Cache-Control": "private, no-store" } };

/**
 * `GET /api/recherche/droits` : droits du compte connecté que la Formation et le Recrutement calculent eux-mêmes en base, lus par la
 * recherche globale (Ctrl + K) à son ouverture. Aucune donnée personnelle. Un module en erreur ne bloque pas la recherche : ses pages
 * réservées ne sont simplement pas proposées.
 */
export async function lireDroitsRecherche(): Promise<Response> {
  if (!(await utilisateurCourant())) return Response.json([], { ...SANS_CACHE, status: 401 });
  const lus = await Promise.allSettled([droitsRechercheFormation(), droitsRechercheRecrutement()]);
  const droits = lus.flatMap((r): DroitModule[] => {
    if (r.status === "fulfilled") return r.value;
    console.error("Droits de la recherche illisibles :", r.reason instanceof Error ? r.reason.message : r.reason);
    return [];
  });
  return Response.json(droits, SANS_CACHE);
}
