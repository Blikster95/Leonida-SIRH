import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import type { EvenementHistorique } from "./types";

export type ObjetHistorique = "FORMATION" | "SESSION" | "PROPOSITION" | "LISTE" | "INSCRIPTION" | "EXPORT";
export type Trace = {
  objet: ObjetHistorique;
  idObjet: number;
  action: string;
  auteur: number;
  ancienne?: string | null;
  nouvelle?: string | null;
  commentaire?: string | null;
};

/** Trace une action clé (auteur, date, ancienne et nouvelle valeur, commentaire). */
export async function tracer(t: Trace, client?: PoolClient) {
  await (client ?? db()).query(
    `insert into public.formation_historique (objet, id_objet, action, id_auteur, ancienne, nouvelle, commentaire)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [t.objet, t.idObjet, t.action, t.auteur, t.ancienne ?? null, t.nouvelle ?? null, t.commentaire ?? null],
  );
}

export const LIBELLES_ACTION: Record<string, string> = {
  CREATION: "Création",
  MODIFICATION: "Modification",
  STATUT: "Changement de statut",
  SESSION_AJOUT: "Session ajoutée",
  SESSION_MODIFICATION: "Session modifiée",
  SESSION_ANNULATION: "Session annulée",
  INSCRIPTION_DEMANDE: "Demande d’inscription",
  INSCRIPTION_ANNULATION: "Demande d’inscription annulée",
  ENREGISTREMENT: "Brouillon enregistré",
  SOUMISSION: "Proposition envoyée",
  VALIDATION_MANAGER: "Validée par le manager",
  VALIDATION_RH: "Validée par les RH : réalisation autorisée",
  COMPLEMENT: "Complément demandé",
  REFUS: "Refusée",
  LIVRAISON: "Contenu livré",
  CORRECTION: "Contenu à corriger",
  PUBLICATION: "Publiée au catalogue",
  RETRAIT: "Retirée",
  TEMPS: "Temps de création mis à jour",
  SUPPORT_AJOUT: "Support ajouté",
  SUPPORT_SUPPRESSION: "Support supprimé",
  RELANCE: "Relance (validation en retard)",
  LISTE_AJOUT: "Valeur ajoutée",
  LISTE_MODIFICATION: "Valeur modifiée",
  EXPORT: "Export du catalogue",
};

export async function lireHistorique(objet: ObjetHistorique, idObjet: number): Promise<EvenementHistorique[]> {
  const { rows } = await db().query<{ id: number; action: string; prenom: string | null; nom: string | null; ancienne: string | null; nouvelle: string | null; commentaire: string | null; creeLe: string }>(
    `select h.id::int as id, h.action, c.prenom, c.nom, h.ancienne, h.nouvelle, h.commentaire, h.cree_le::text as "creeLe"
       from public.formation_historique h left join public.collaborateurs c on c.id_collaborateur = h.id_auteur
      where h.objet = $1 and h.id_objet = $2 order by h.cree_le desc, h.id desc limit 100`,
    [objet, idObjet],
  );
  return rows.map((r) => ({ id: r.id, action: r.action, auteur: r.prenom ? `${r.prenom} ${nomPropre(r.nom ?? "")}` : "Système", ancienne: r.ancienne, nouvelle: r.nouvelle, commentaire: r.commentaire, creeLe: r.creeLe }));
}
