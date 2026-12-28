import "server-only";
import { SERVICES_DIRECTION } from "@/core/navigation/menu";
import { utilisateurCourant, type Utilisateur } from "./session";

/**
 * Tableau de bord RH : les RH (service RH et RH_ADMIN) et les directeurs, c'est-à-dire les encadrants du service Direction. Règle
 * unique, partagée par la Vue globale et par les modules qui lui fournissent des chiffres (`src/workflows/indicateurs-globaux.ts`).
 */
export const accesIndicateursRh = (u: Pick<Utilisateur, "role" | "code_service">) =>
  u.role === "RH_ADMIN" || u.code_service === "RH" || (u.role === "MANAGER" && SERVICES_DIRECTION.includes(u.code_service));

/** À appeler par tout module avant de lire des chiffres de toute l'entreprise : compte effectif relu en base, refus sinon. */
export async function verifierAccesIndicateursRh(): Promise<void> {
  const u = await utilisateurCourant();
  if (!u || !accesIndicateursRh(u)) throw new Error("Indicateurs réservés aux RH et aux directeurs.");
}
