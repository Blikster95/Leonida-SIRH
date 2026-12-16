import "server-only";
import { creerAlerte } from "@/core/alertes";

type Niveau = "ROUGE" | "ORANGE" | "VERT";

/**
 * Notifications du module (centre existant, origine « FORMATION »), envoyées après validation de la transaction.
 * Une notification qui échoue n'annule jamais l'action métier : l'échec est seulement journalisé.
 */
export async function notifier(destinataires: (number | null | undefined)[], niveau: Niveau, intitule: string, lien: string, corps?: string) {
  const ids = [...new Set(destinataires.filter((d): d is number => typeof d === "number" && d > 0))];
  await Promise.all(
    ids.map((destinataire) =>
      creerAlerte({ destinataire, module: "FORMATION", niveau, intitule, lien, corps }).catch((e) =>
        console.error("Notification Formation non envoyée :", e instanceof Error ? e.message : e),
      ),
    ),
  );
}
