import "server-only";
import { cache } from "react";
import { db } from "@/core/db";

/**
 * Pastilles orange « action attendue » du menu latéral et des sous-onglets. Source unique de vérité : les notifications
 * du bandeau du haut (`public.alertes`) créées avec `pastille: true` (migration 0039). Chaque notification non lue de ce
 * type compte pour le chemin de son `lien` (sans `?` ni `#`) ; lue (bulle, Mes échanges, ou ouverture de l'élément via
 * `acquitterNotifications`), elle quitte à la fois le bandeau et les pastilles. Le vert (validation) ne compte jamais.
 */

/** Liens des notifications « pastille » non lues de l'utilisateur. Mémorisé pour la requête ; colonne absente → aucune. */
export const lireLiensNonLus = cache(async (idUtilisateur: number): Promise<string[]> => {
  try {
    const { rows } = await db().query<{ lien: string }>(
      `select lien from public.alertes
        where id_destinataire = $1 and pastille and not lu and deleted_at is null and niveau <> 'VERT'`,
      [idUtilisateur],
    );
    return rows.map((r) => r.lien);
  } catch {
    return [];
  }
});

/** Chemin d'un lien de notification, sans paramètres ni ancre : « /communication/documents?demande=3 » → « /communication/documents ». */
export const cheminDe = (lien: string) => lien.replace(/[?#].*$/, "");

/** Nombre de notifications non lues par chemin (ex. « /communication/tickets/12 » : 1). */
export const lirePastillesMenu = cache(async (idUtilisateur: number): Promise<Record<string, number>> => {
  const pastilles: Record<string, number> = {};
  for (const lien of await lireLiensNonLus(idUtilisateur)) {
    const chemin = cheminDe(lien);
    pastilles[chemin] = (pastilles[chemin] ?? 0) + 1;
  }
  return pastilles;
});

/** Ensemble des liens non lus, pour marquer d'une pastille les lignes concernées (ticket, document, demande). */
export const lireLiensNonLusEnsemble = async (idUtilisateur: number) => new Set(await lireLiensNonLus(idUtilisateur));

/** Total d'une entrée : ses propres pastilles et celles de ses sous-chemins (ex. « /communication » ← « /communication/tickets/12 »). */
export const totalPastilles = (pastilles: Record<string, number>, href: string) =>
  Object.entries(pastilles).reduce((n, [h, v]) => (h === href || h.startsWith(`${href}/`) ? n + v : n), 0);

/** Pastille « Mes tickets » de Mes échanges : réponses du service RH non lues, toujours séparée des mails non lus. */
export const CHEMIN_PASTILLE_TICKETS = "/mes-echanges/tickets";
