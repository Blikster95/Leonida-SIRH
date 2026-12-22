import { idPositif } from "@/core/outils";
import { lireMatrice } from "../donnees/lecture";
import { Matrice9Box } from "./Matrice9Box";

/** « 9-box & Talents » (RH_ADMIN, revérifié par `lireMatrice`) : filtres lus dans l'URL. */
export async function Talents({ service, campagne }: { service?: string; campagne?: string }) {
  return <Matrice9Box matrice={await lireMatrice({ service, campagne: idPositif(campagne) })} />;
}
