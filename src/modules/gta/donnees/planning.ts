import "server-only";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { EN_POSTE } from "@/core/auth/session";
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
  /** Annulation en attente d'une demande validée : `jours` concernés, ou null pour toute la demande. */
  annulation: { jours: string[] | null } | null;
};

/** Demande placée au planning ; `motif` est déjà masqué (« ABSENT ») dans la vue équipe. */
export type CasePlanning = Omit<Ligne, "type"> & { motif: MotifEquipe };

const COLONNES = `d.id, d.id_collaborateur as "idCollaborateur", d.type_demande as type, d.statut,
  d.date_debut::text as "dateDebut", d.demi_journee_debut as "demiJourneeDebut",
  d.date_fin::text as "dateFin", d.demi_journee_fin as "demiJourneeFin",
  (select json_build_object('jours', a.jours_cibles) from public.gta_annulations a
    where a.id_demande = d.id and a.statut = 'EN_ATTENTE' and d.statut = 'VALIDEE') as annulation`;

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

/** `subordonne` : subordonné direct (N-1) de l'utilisateur connecté, quand celui-ci est manager. */
export type MembreEquipe = { id: number; nom: string; moi: boolean; manager: boolean; subordonne: boolean };

/**
 * « Planning de mon équipe » : responsable hiérarchique (N+1, `id_manager`) en tête s'il est présent, puis le
 * collaborateur connecté, les collaborateurs présents rattachés au même manager et, si l'utilisateur est manager,
 * ses subordonnés directs présents (N-1), et leurs demandes. Le motif des autres est masqué ici, côté serveur : un motif sensible d'autrui n'est jamais envoyé au navigateur. Sans manager
 * rattaché, l'équipe se réduit au collaborateur lui-même.
 */
export async function lirePlanningEquipe(
  idCollaborateur: number,
  mois: string,
): Promise<{ membres: MembreEquipe[]; cases: CasePlanning[]; sansManager: boolean }> {
  const { debut, fin } = bornesMois(mois);
  const { rows: membres } = await db().query<{
    id: number;
    prenom: string;
    nom: string;
    sansManager: boolean;
    manager: boolean;
    subordonne: boolean;
  }>(
    `select c.id_collaborateur as id, c.prenom, c.nom, moi.id_manager is null as "sansManager",
            c.id_collaborateur is not distinct from moi.id_manager as manager,
            c.id_manager is not distinct from moi.id_collaborateur and c.id_collaborateur <> moi.id_collaborateur as subordonne
       from public.collaborateurs moi
       join public.collaborateurs c
         on c.id_collaborateur = moi.id_collaborateur
         or (moi.id_manager is not null and c.id_manager = moi.id_manager and ${EN_POSTE})
         or (c.id_collaborateur = moi.id_manager and c.id_collaborateur <> moi.id_collaborateur and ${EN_POSTE})
         -- Utilisateur manager : ses subordonnés directs (N-1) présents.
         or (c.id_manager = moi.id_collaborateur and c.id_collaborateur <> moi.id_collaborateur and ${EN_POSTE})
      where moi.id_collaborateur = $1
      -- Manager (N+1), puis soi, puis les pairs, puis les subordonnés (N-1), par nom.
      order by c.id_collaborateur is distinct from moi.id_manager, c.id_collaborateur <> $1,
               c.id_manager is not distinct from moi.id_collaborateur, c.nom, c.prenom`,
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
    membres: membres.map((m) => ({
      id: m.id,
      nom: `${m.prenom} ${nomPropre(m.nom)}`,
      moi: m.id === idCollaborateur,
      manager: m.manager && m.id !== idCollaborateur,
      subordonne: m.subordonne,
    })),
    // Absences EN_ATTENTE et VALIDEE de chacun : motif réel pour l'utilisateur connecté, « Absent » pour
    // les motifs sensibles des autres (masqués ici, côté serveur).
    // Une annulation en attente ne regarde que le salarié et ses valideurs : jamais montrée aux collègues.
    // Le préavis d'un collègue annoncerait son départ, et il n'est pas absent : il n'est pas transmis.
    cases: rows.filter((l) => l.type !== "PREAVIS" || l.idCollaborateur === idCollaborateur).map(({ type, annulation, ...l }) => {
      const moi = l.idCollaborateur === idCollaborateur;
      return { ...l, motif: moi ? type : motifPourEquipe(type), annulation: moi ? annulation : null };
    }),
    sansManager: membres[0]?.sansManager ?? true,
  };
}
