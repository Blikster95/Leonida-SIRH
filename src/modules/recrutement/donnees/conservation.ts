import "server-only";
import { apresReponseUneFoisParJour } from "@/core/outils/quotidien";
import { purgerEtTracer } from "@/core/securite";

/**
 * RGPD (EB § 7) : anonymise les cooptations et les candidatures sans contact depuis la durée de conservation paramétrée
 * (`retention_mois`, `retention_candidatures_mois`) et supprime leurs fichiers (fonctions SQL de la migration 0048).
 * Planifiée à l'ouverture de l'écran production, sauf pendant la visite guidée : exécutée après l'envoi de la page, une fois par jour
 * et par instance ; toute purge est inscrite au journal d'audit (`RGPD_PURGE`). L'accès n'en dépend pas : toute lecture nominative
 * exclut déjà les données échues (`candidatureConservee`, `cooptationConservee`).
 */
export const planifierConservation = () => apresReponseUneFoisParJour("purge-recrutement", () => purgerEtTracer("cooptations", "candidatures"));
