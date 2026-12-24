import "server-only";
import { isIP } from "node:net";
import { headers } from "next/headers";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { masquerMetadonnees, masquerTexte } from "./masquage";
import { SEVERITE_PAR_DEFAUT, type ActionSecurite, type Metadonnees, type Severite } from "./types";

export type EvenementSecurite = {
  action: ActionSecurite;
  /** Utilisateur réel, relu côté serveur ; null si personne n'est authentifié (échec de connexion). */
  acteur: number | null;
  /** Compte simulé en mode proxy ; par défaut, l'acteur lui-même. */
  utilisateurEffectif?: number;
  ressource?: { type: string; id?: string | number };
  /** Contexte utile, sans donnée sensible : mots de passe, secrets, NIR et IBAN sont masqués par précaution. */
  metadata?: Metadonnees;
  /** Par défaut : `SEVERITE_PAR_DEFAUT[action]`. */
  severite?: Severite;
  /** Travail automatique exécuté après la réponse (`after`) : ni adresse IP ni navigateur, ceux du visiteur n'y sont pour rien. */
  automatique?: boolean;
};

/** Adresse IP et navigateur de la requête. Sur Vercel, ces en-têtes d'IP sont réécrits par la plateforme. */
async function origineRequete() {
  const h = await headers();
  const ip = (h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "").trim();
  return { ip: isIP(ip) ? ip : null, agent: masquerTexte(h.get("user-agent") ?? "").slice(0, 400) || null };
}

async function inserer(e: EvenementSecurite, client?: PoolClient) {
  const { ip, agent } = e.automatique ? { ip: null, agent: null } : await origineRequete();
  const idRessource = e.ressource?.id;
  await (client ?? db()).query(
    `insert into public.security_audit_logs
       (actor_user_id, effective_user_id, action, resource_type, resource_id, metadata, ip_address, user_agent, severity)
     values ($1, $2, $3, $4, $5, $6::jsonb, $7::inet, $8, $9)`,
    [
      e.acteur,
      e.utilisateurEffectif ?? e.acteur,
      e.action,
      e.ressource?.type ?? null,
      idRessource === undefined ? null : masquerTexte(String(idRessource)),
      JSON.stringify(masquerMetadonnees(e.metadata ?? {})),
      ip,
      agent,
      e.severite ?? SEVERITE_PAR_DEFAUT[e.action],
    ],
  );
}

/**
 * Inscrit un événement au journal d'audit. À appeler depuis une Server Action ou une route, jamais depuis le navigateur.
 * - Sans `client` : ne lève jamais d'erreur (une panne du journal ne coupe pas la connexion des salariés) et renvoie
 *   `false` si rien n'a été écrit. Pour une action qui ne doit pas exister sans trace, refuser si le retour est `false`.
 * - Avec le `client` d'une transaction (`enTransaction`) : l'erreur remonte, et l'action métier est annulée avec la trace.
 */
export async function logSecurityEvent(e: EvenementSecurite, client?: PoolClient): Promise<boolean> {
  if (client) {
    await inserer(e, client);
    return true;
  }
  try {
    await inserer(e);
    return true;
  } catch (erreur) {
    // Message seul : le détail PostgreSQL peut contenir la ligne refusée.
    console.error(`Journal d'audit : ${e.action} non enregistré :`, erreur instanceof Error ? erreur.message : "erreur inconnue");
    return false;
  }
}
