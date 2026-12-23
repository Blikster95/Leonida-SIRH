import "server-only";
import { purgerEtTracer } from "@/core/securite";

/**
 * RGPD (EB § 7) : anonymise les cooptations et les candidatures sans contact depuis la durée de conservation paramétrée
 * (`retention_mois`, `retention_candidatures_mois`) et supprime leurs fichiers (fonctions SQL de la migration 0048).
 * Appelée à l'ouverture de l'écran production, sauf pendant la visite guidée ; toute purge est inscrite au journal d'audit (`RGPD_PURGE`).
 */
export const appliquerConservation = () => purgerEtTracer("cooptations", "candidatures");
