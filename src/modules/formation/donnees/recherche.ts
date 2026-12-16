import "server-only";
import { rechercherDansCatalogue, type ResultatFormation } from "./catalogue";
import { lireAcces } from "./droits";

/** Recherche dans le catalogue, selon les droits de l'utilisateur connecté (pour une future recherche globale). */
export async function rechercherFormations(q: string): Promise<ResultatFormation[]> {
  return rechercherDansCatalogue(q, await lireAcces());
}
