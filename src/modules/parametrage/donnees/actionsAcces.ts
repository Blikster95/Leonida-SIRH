"use server";

import { demarrerSimulation } from "@/core/auth/simulation";
import { sessionSecurite } from "./droitsSecurite";

/**
 * « Tester » : ouvre le mode proxy sur ce compte, puis l'accueil. Le socle revérifie le vrai compte et la cible, et inscrit
 * `PROXY_START` au journal dans la même transaction. Refusé pendant un test déjà en cours.
 */
export async function testerCompte(id: number): Promise<{ erreur: string }> {
  const s = await sessionSecurite();
  if (!s) return { erreur: "Réservé à un administrateur RH." };
  if (s.simulation) return { erreur: "Quittez d'abord le test en cours." };
  return demarrerSimulation(id);
}
