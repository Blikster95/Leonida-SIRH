import "server-only";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { PRESENT } from "@/core/auth/session";
import { bornesMois } from "./calendrier";
import { motifPourEquipe, type DemiJourneeDebut, type DemiJourneeFin, type MotifEquipe, type Statut, type TypeDemande } from "./types";

/*
 * Lectures du planning de l'Espace Utilisateur : demandes EN_ATTENTE et VALIDEE qui touchent le mois.
 * Heures supplémentaires exclues (pas d'absence à placer), comme dans le planning de l'Espace Expert.
 */

type Ligne = {
  id: number;
  idCollaborateur: number;
  type: TypeDemande;
  statut: Statut;
  dateDebut: string;
  demiJourneeDebut: DemiJourneeDebut;
  dateFin: string;
  demiJourneeFin: DemiJourneeFin;
};

/** Demande placée au planning ; `motif` est déjà masqué (« ABSENT ») dans la vue équipe. */
export type CasePlanning = Omit<Ligne, "type"> & { motif: MotifEquipe };

const COLONNES = `d.id, d.id_collaborateur as "idCollaborateur", d.type_demande as type, d.statut,
  d.date_debut::text as "dateDebut", d.demi_journee_debut as "demiJourneeDebut",
  d.date_fin::text as "dateFin", d.demi_journee_fin as "demiJourneeFin"`;

const FILTRE = `d.statut in ('EN_ATTENTE', 'VALIDEE') and d.type_demande <> 'HEURES_SUP'
  and d.date_debut <= $3::date and d.date_fin >= $2::date`;

/** « Mon planning » : demandes du collaborateur connecté, motif réel. */
export async function lireMonPlanning(idCollaborateur: number, mois: string): Promise<CasePlanning[]> {
  const { debut, fin } = bornesMois(mois);
  const { rows } = await db().query<Ligne>(`select ${COLONNES} from public.gta_demandes d where d.id_collaborateur = $1 and ${FILTRE}`, [
    idCollaborateur,
    debut,
    fin,
  ]);
  return rows.map(({ type, ...l }) => ({ ...l, motif: type }));
}

export type MembreEquipe = { id: number; nom: string; moi: boolean };

/**
 * « Planning de mon équipe » : collaborateurs présents rattachés au même manager que le collaborateur connecté
 * (lui compris), et leurs demandes. Le motif des collègues est masqué ici, côté serveur : un motif sensible
 * n'est jamais envoyé au navigateur. Sans manager rattaché, l'équipe se réduit au collaborateur lui-même.
 */
export async function lirePlanningEquipe(
  idCollaborateur: number,
  mois: string,
): Promise<{ membres: MembreEquipe[]; cases: CasePlanning[]; sansManager: boolean }> {
  const { debut, fin } = bornesMois(mois);
  const { rows: membres } = await db().query<{ id: number; prenom: string; nom: string; sansManager: boolean }>(
    `select c.id_collaborateur as id, c.prenom, c.nom, moi.id_manager is null as "sansManager"
       from public.collaborateurs moi
       join public.collaborateurs c
         on c.id_collaborateur = moi.id_collaborateur
         or (moi.id_manager is not null and c.id_manager = moi.id_manager and ${PRESENT})
      where moi.id_collaborateur = $1
      order by c.id_collaborateur <> $1, c.nom, c.prenom`,
    [idCollaborateur],
  );
  const ids = membres.map((m) => m.id);
  const { rows } = ids.length
    ? await db().query<Ligne>(`select ${COLONNES} from public.gta_demandes d where d.id_collaborateur = any ($1::int[]) and ${FILTRE}`, [
        ids,
        debut,
        fin,
      ])
    : { rows: [] as Ligne[] };
  return {
    membres: membres.map((m) => ({ id: m.id, nom: `${m.prenom} ${nomPropre(m.nom)}`, moi: m.id === idCollaborateur })),
    // Même règle pour soi dans la vue équipe : elle montre ce que voient les collègues.
    cases: rows.map(({ type, ...l }) => ({ ...l, motif: motifPourEquipe(type) })),
    sansManager: membres[0]?.sansManager ?? true,
  };
}
