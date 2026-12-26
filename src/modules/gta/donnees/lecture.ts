import "server-only";
import { cache } from "react";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import type { Disponible } from "./calendrier";
import { favorisParDefaut, type ProfilEligibilite } from "./eligibilite";
import { HEURES_PAR_JOUR, TYPES_DEMANDE, type Demande, type Soldes, type TypeDemande } from "./types";

type Requeteur = Pick<PoolClient, "query">;

/** Justificatif de la demande `d` (nom, type, taille ; jamais le contenu), ou null. Objet JSON relu tel quel par pg. */
export const SQL_JUSTIFICATIF = `(select json_build_object('nom', j.nom_fichier, 'type', j.type_mime, 'taille', j.taille)
     from public.gta_justificatifs j where j.id_demande = d.id) as justificatif`;

const JSON_ANNULATION = `json_build_object('statut', a.statut, 'motif', a.motif, 'motifRefus', a.motif_refus,
            'demandeeLe', a.demandee_le, 'decideeLe', a.decidee_le, 'jours', a.jours_cibles)`;

/** Dernière demande d'annulation de la demande `d`, ou null, et les précédentes. */
export const SQL_ANNULATION = `(select ${JSON_ANNULATION}
     from public.gta_annulations a where a.id_demande = d.id order by a.id desc limit 1) as annulation,
  (select coalesce(json_agg(${JSON_ANNULATION} order by a.id), '[]'::json) from public.gta_annulations a
    where a.id_demande = d.id and a.id < (select max(z.id) from public.gta_annulations z where z.id_demande = d.id)) as "annulationsPassees"`;

/** Les dates sont relues en texte (« AAAA-MM-JJ ») : pg les convertirait sinon en Date locale. */
const COLONNES = `d.id, d.type_demande as type, d.date_debut::text as "dateDebut", d.demi_journee_debut as "demiJourneeDebut",
  d.date_fin::text as "dateFin", d.demi_journee_fin as "demiJourneeFin", d.nb_jours_ouvres as "nbJoursOuvres",
  d.nb_heures as "nbHeures", d.statut, d.commentaire, d.motif_refus as "motifRefus", d.created_at as "creeLe",
  ${SQL_JUSTIFICATIF}, ${SQL_ANNULATION}`;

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
    cet: string;
    attente_cp: string;
    attente_rtt: string;
    attente_cet: string;
    attente_recup: string;
    attente_hs: string;
  }>(
    `select c.solde_cp as cp, c.solde_rtt as rtt, c.taux_temps_travail as taux,
            coalesce(r.solde_heures_recup, 0) as recup,
            coalesce(e.solde_jours_cet, 0) as cet,
            coalesce(sum(d.nb_jours_ouvres) filter (where d.type_demande = 'CP'), 0) as attente_cp,
            coalesce(sum(d.nb_jours_ouvres) filter (where d.type_demande = 'RTT'), 0) as attente_rtt,
            coalesce(sum(d.nb_jours_ouvres) filter (where d.type_demande = 'CET'), 0) as attente_cet,
            coalesce(sum(d.nb_jours_ouvres) filter (where d.type_demande = 'RECUPERATION'), 0) * $2 as attente_recup,
            coalesce(sum(d.nb_heures) filter (where d.type_demande = 'HEURES_SUP'), 0) as attente_hs
       from public.collaborateurs c
       left join public.gta_compteurs_recup r on r.id_collaborateur = c.id_collaborateur
       left join public.gta_compteurs_cet e on e.id_collaborateur = c.id_collaborateur
       left join public.gta_demandes d on d.id_collaborateur = c.id_collaborateur and d.statut = 'EN_ATTENTE'
      where c.id_collaborateur = $1
      group by c.id_collaborateur, r.solde_heures_recup, e.solde_jours_cet`,
    [idCollaborateur, HEURES_PAR_JOUR],
  );
  const l = rows[0];
  if (!l) return null;
  return {
    cp: Number(l.cp),
    rtt: Number(l.rtt),
    cet: Number(l.cet),
    recupHeures: Number(l.recup),
    tauxTempsTravail: Number(l.taux),
    enAttente: {
      cp: Number(l.attente_cp),
      rtt: Number(l.attente_rtt),
      cet: Number(l.attente_cet),
      recup: Number(l.attente_recup),
      heuresSup: Number(l.attente_hs),
    },
  };
}

/**
 * Profil d'éligibilité aux motifs : type de contrat et date d'ancienneté qui fait foi (ADP : manuelle si renseignée, sinon date d'embauche ; null = date d'embauche) lues dans la table centrale,
 * solde CET réel (0 sans ligne dans `gta_compteurs_cet`). Lu une fois par affichage ; avec `q` (transaction, ou compteurs qui
 * viennent d'être synchronisés), toujours relu.
 */
export const lireProfilEligibilite = (idCollaborateur: number, q?: Requeteur): Promise<ProfilEligibilite | null> =>
  q ? profilEligibilite(idCollaborateur, q) : profilAffiche(idCollaborateur);

const profilAffiche = cache((idCollaborateur: number) => profilEligibilite(idCollaborateur, db()));

async function profilEligibilite(idCollaborateur: number, q: Requeteur): Promise<ProfilEligibilite | null> {
  const { rows } = await q.query<{ type_contrat: string; date_anciennete: string; date_embauche: string; cet: string; repos: boolean; forfait: boolean }>(
    `select c.type_contrat, coalesce(c.date_anciennete, c.date_embauche)::text as date_anciennete, c.date_embauche::text,
            coalesce(e.solde_jours_cet, 0) as cet,
            -- Droits RTT / JDR : cycle actuel qui en acquiert, ou reliquat d'un ancien cycle encore utilisable.
            (coalesce(g.rtt_annuels, 0) > 0 or coalesce(g.est_forfait_jours, false)
             or exists (select 1 from public.gta_compteurs_repos r
                         where r.id_collaborateur = c.id_collaborateur and r.perdu is null
                           and r.acquis + r.ajustement - r.consomme > 0)) as repos,
            -- Forfait jours : pas de régime d'heures supplémentaires.
            coalesce(g.est_forfait_jours, false) as forfait
       from public.collaborateurs c
       left join public.gta_compteurs_cet e on e.id_collaborateur = c.id_collaborateur
       left join public.gta_cycles_travail g on g.code = c.cycle_travail
      where c.id_collaborateur = $1`,
    [idCollaborateur],
  );
  const l = rows[0];
  return l
    ? {
        typeContrat: l.type_contrat,
        dateAnciennete: l.date_anciennete,
        dateEmbauche: l.date_embauche,
        soldeCet: Number(l.cet),
        droitsRepos: l.repos,
        forfaitJours: l.forfait,
      }
    : null;
}

/**
 * Cumul des transferts vers le CET (`public.gta_transferts_cet`) sur l'année civile `annee` : total transféré
 * et part de la 5e semaine de CP, base des plafonds annuels (10 j au total, 5 j de CP).
 */
export async function lireCumulTransfertsCet(
  idCollaborateur: number,
  annee: number,
  q: Requeteur = db(),
): Promise<{ total: number; cp: number }> {
  const { rows } = await q.query<{ total: string; cp: string }>(
    `select coalesce(sum(total), 0) as total, coalesce(sum(jours_cp), 0) as cp
       from public.gta_transferts_cet
      where id_collaborateur = $1 and annee = $2`,
    [idCollaborateur, annee],
  );
  return { total: Number(rows[0]?.total ?? 0), cp: Number(rows[0]?.cp ?? 0) };
}

/** Motifs favoris du collaborateur (favoris par défaut adaptés à son profil s'il n'a rien enregistré). */
export async function lireFavoris(idCollaborateur: number, profil: ProfilEligibilite, q: Requeteur = db()): Promise<TypeDemande[]> {
  const { rows } = await q.query<{ types: string[] }>("select types from public.gta_favoris where id_collaborateur = $1", [
    idCollaborateur,
  ]);
  if (!rows[0]) return favorisParDefaut(profil);
  return rows[0].types.filter((t): t is TypeDemande => (TYPES_DEMANDE as readonly string[]).includes(t));
}

/** Soldes disponibles pour une nouvelle demande : solde réel moins les demandes déjà en attente. */
export const disponible = (s: Soldes): Disponible => ({
  CP: s.cp - s.enAttente.cp,
  RTT: s.rtt - s.enAttente.rtt,
  CET: s.cet - s.enAttente.cet,
  RECUP: s.recupHeures - s.enAttente.recup,
});

/** Identité imprimée sur le relevé GTA, lue dans la table centrale (`public.collaborateurs`). */
export type IdentiteReleve = {
  id: number;
  nom: string;
  prenom: string;
  codeService: string;
  /** Code du cycle (« 35H », « 39H », « FORFAIT_JOURS »…) et libellé du paramétrage. */
  cycle: string | null;
  libelleCycle: string | null;
  dateEntree: string | null;
};

export async function lireIdentiteReleve(idCollaborateur: number, q: Requeteur = db()): Promise<IdentiteReleve | null> {
  const { rows } = await q.query<IdentiteReleve>(
    `select c.id_collaborateur as id, c.nom, c.prenom, c.code_service as "codeService",
            c.cycle_travail as cycle, g.libelle as "libelleCycle", c.date_embauche::text as "dateEntree"
       from public.collaborateurs c
       left join public.gta_cycles_travail g on g.code = c.cycle_travail
      where c.id_collaborateur = $1`,
    [idCollaborateur],
  );
  return rows[0] ?? null;
}
