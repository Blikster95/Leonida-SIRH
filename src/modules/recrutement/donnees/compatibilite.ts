import "server-only";
import type { PoolClient } from "pg";

/*
 * Lot 3 – Analyse de compatibilité interne : point d'accroche prévu par le Lot 2 (L2-N04, L2-O02).
 * Le Lot 2 enregistre seulement la DEMANDE d'analyse (table `recrutement_analyses_compatibilite`) depuis une
 * demande validée ou en analyse RH. Le Lot 3 fournira son propre `MoteurCompatibilite` : il lira les demandes
 * « DEMANDEE », calculera les profils internes compatibles (compétences, service, contrat) et remplira `resultat`.
 * Tant qu'il n'est pas livré, `moteurParDefaut` ne fait que consigner la demande.
 */

export type ProfilCompatible = { idCollaborateur: number; score: number; competencesCommunes: string[] };

export interface MoteurCompatibilite {
  /** Démarre l'analyse d'une demande ; retourne l'identifiant de l'analyse créée. */
  lancer(c: PoolClient, idDemande: number, auteur: number): Promise<number>;
}

export const moteurParDefaut: MoteurCompatibilite = {
  async lancer(c, idDemande, auteur) {
    const { rows } = await c.query<{ id: string }>(
      "insert into public.recrutement_analyses_compatibilite (id_demande, demandee_par) values ($1, $2) returning id",
      [idDemande, auteur],
    );
    return Number(rows[0].id);
  },
};

/** Une analyse encore ouverte (demandée ou en cours) pour la demande liée à l'offre ? (À VALIDER n° 8) */
export async function analyseEnCours(c: PoolClient, idDemande: number | null): Promise<boolean> {
  if (!idDemande) return false;
  const { rows } = await c.query<{ ok: boolean }>(
    "select exists (select 1 from public.recrutement_analyses_compatibilite where id_demande = $1 and statut in ('DEMANDEE', 'EN_COURS')) as ok",
    [idDemande],
  );
  return rows[0]?.ok ?? false;
}
