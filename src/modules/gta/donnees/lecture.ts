import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import type { Demande, Soldes } from "./types";

type Requeteur = Pick<PoolClient, "query">;

/** Les dates sont relues en texte (« AAAA-MM-JJ ») : pg les convertirait sinon en Date locale. */
const COLONNES = `d.id, d.type_demande as type, d.date_debut::text as "dateDebut", d.demi_journee_debut as "demiJourneeDebut",
  d.date_fin::text as "dateFin", d.demi_journee_fin as "demiJourneeFin", d.nb_jours_ouvres as "nbJoursOuvres",
  d.nb_heures as "nbHeures", d.statut, d.commentaire, d.motif_refus as "motifRefus", d.created_at as "creeLe"`;

type Ligne = Omit<Demande, "nbJoursOuvres" | "nbHeures" | "creeLe"> & {
  nbJoursOuvres: string;
  nbHeures: string | null;
  creeLe: Date;
};

const versDemande = (l: Ligne): Demande => ({
  ...l,
  nbJoursOuvres: Number(l.nbJoursOuvres),
  nbHeures: l.nbHeures === null ? null : Number(l.nbHeures),
  creeLe: l.creeLe.toISOString(),
});

/** Historique du salarié, le plus récent d'abord. */
export async function lireDemandes(idCollaborateur: number, q: Requeteur = db()): Promise<Demande[]> {
  const { rows } = await q.query<Ligne>(
    `select ${COLONNES} from public.gta_demandes d
      where d.id_collaborateur = $1
      order by d.created_at desc, d.id desc`,
    [idCollaborateur],
  );
  return rows.map(versDemande);
}

/**
 * Soldes CP et RTT et taux de temps de travail lus dans la table centrale (`public.collaborateurs`),
 * compteur de récupération GTA (0 sans ligne) et volumes des demandes encore EN_ATTENTE.
 */
export async function lireSoldes(idCollaborateur: number, q: Requeteur = db()): Promise<Soldes | null> {
  const { rows } = await q.query<{
    cp: string;
    rtt: string;
    taux: string;
    recup: string;
    attente_cp: string;
    attente_rtt: string;
    attente_hs: string;
  }>(
    `select c.solde_cp as cp, c.solde_rtt as rtt, c.taux_temps_travail as taux,
            coalesce(r.solde_heures_recup, 0) as recup,
            coalesce(sum(d.nb_jours_ouvres) filter (where d.type_demande = 'CP'), 0) as attente_cp,
            coalesce(sum(d.nb_jours_ouvres) filter (where d.type_demande = 'RTT'), 0) as attente_rtt,
            coalesce(sum(d.nb_heures) filter (where d.type_demande = 'HEURES_SUP'), 0) as attente_hs
       from public.collaborateurs c
       left join public.gta_compteurs_recup r on r.id_collaborateur = c.id_collaborateur
       left join public.gta_demandes d on d.id_collaborateur = c.id_collaborateur and d.statut = 'EN_ATTENTE'
      where c.id_collaborateur = $1
      group by c.id_collaborateur, r.solde_heures_recup`,
    [idCollaborateur],
  );
  const l = rows[0];
  if (!l) return null;
  return {
    cp: Number(l.cp),
    rtt: Number(l.rtt),
    recupHeures: Number(l.recup),
    tauxTempsTravail: Number(l.taux),
    enAttente: { cp: Number(l.attente_cp), rtt: Number(l.attente_rtt), heuresSup: Number(l.attente_hs) },
  };
}

/** Soldes disponibles pour une nouvelle demande : solde réel moins les demandes déjà en attente. */
export const disponible = (s: Soldes) => ({ CP: s.cp - s.enAttente.cp, RTT: s.rtt - s.enAttente.rtt });
