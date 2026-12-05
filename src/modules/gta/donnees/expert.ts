import "server-only";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { PRESENT } from "@/core/auth/session";
import { bornesMois } from "./calendrier";
import type { Compteur, DemandeAValider, DemandeEquipe, Regularisation, SalarieEquipe, Statut, TypeDemande } from "./types";

/*
 * Lectures de l'Espace Expert. Phase de build (CLAUDE.md) : toute l'entreprise est visible,
 * sans filtrage par id_manager ; le filtrage par rôle viendra une fois le module finalisé.
 */

const nomComplet = (prenom: string, nom: string) => `${prenom} ${nomPropre(nom)}`;

/** File de validation : toutes les demandes EN_ATTENTE, les plus anciennes d'abord. */
export async function lireFileAttente(): Promise<DemandeAValider[]> {
  const { rows } = await db().query<{
    id: number;
    type: TypeDemande;
    dateDebut: string;
    demiJourneeDebut: "JOURNEE" | "APRES_MIDI";
    dateFin: string;
    demiJourneeFin: "JOURNEE" | "MATIN";
    nbJoursOuvres: string;
    nbHeures: string | null;
    statut: Statut;
    commentaire: string | null;
    motifRefus: string | null;
    creeLe: Date;
    idCollaborateur: number;
    prenom: string;
    nom: string;
    codeService: string;
    mPrenom: string | null;
    mNom: string | null;
  }>(
    `select d.id, d.type_demande as type, d.date_debut::text as "dateDebut", d.demi_journee_debut as "demiJourneeDebut",
            d.date_fin::text as "dateFin", d.demi_journee_fin as "demiJourneeFin", d.nb_jours_ouvres as "nbJoursOuvres",
            d.nb_heures as "nbHeures", d.statut, d.commentaire, d.motif_refus as "motifRefus", d.created_at as "creeLe",
            c.id_collaborateur as "idCollaborateur", c.prenom, c.nom, c.code_service as "codeService",
            m.prenom as "mPrenom", m.nom as "mNom"
       from public.gta_demandes d
       join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur
       left join public.collaborateurs m on m.id_collaborateur = c.id_manager
      where d.statut = 'EN_ATTENTE'
      order by d.created_at, d.id`,
  );
  return rows.map(({ mPrenom, mNom, nbJoursOuvres, nbHeures, creeLe, ...l }) => ({
    ...l,
    nbJoursOuvres: Number(nbJoursOuvres),
    nbHeures: nbHeures === null ? null : Number(nbHeures),
    creeLe: creeLe.toISOString(),
    manager: mPrenom && mNom ? nomComplet(mPrenom, mNom) : null,
  }));
}

/** Services ayant au moins un salarié présent. */
export async function lireServices(): Promise<string[]> {
  const { rows } = await db().query<{ code: string }>(
    `select distinct c.code_service as code from public.collaborateurs c where ${PRESENT} order by 1`,
  );
  return rows.map((r) => r.code);
}

/** Salariés présents (filtrés par service si demandé), triés par nom, avec leurs soldes. */
export async function lireEquipe(service: string | null): Promise<SalarieEquipe[]> {
  const { rows } = await db().query<{
    id: number;
    prenom: string;
    nom: string;
    codeService: string;
    cp: string;
    rtt: string;
    recup: string;
  }>(
    `select c.id_collaborateur as id, c.prenom, c.nom, c.code_service as "codeService",
            c.solde_cp as cp, c.solde_rtt as rtt, coalesce(r.solde_heures_recup, 0) as recup
       from public.collaborateurs c
       left join public.gta_compteurs_recup r on r.id_collaborateur = c.id_collaborateur
      where ${PRESENT} and ($1::text is null or c.code_service = $1)
      order by c.nom, c.prenom`,
    [service],
  );
  return rows.map((r) => ({ ...r, cp: Number(r.cp), rtt: Number(r.rtt), recup: Number(r.recup) }));
}

/** Demandes des salariés présents qui touchent le mois, aux statuts demandés. */
export async function lireDemandesDuMois(mois: string, statuts: Statut[], service: string | null): Promise<DemandeEquipe[]> {
  const { debut, fin } = bornesMois(mois);
  const { rows } = await db().query<Omit<DemandeEquipe, "nbHeures"> & { nbHeures: string | null }>(
    `select d.id, d.id_collaborateur as "idCollaborateur", d.type_demande as type, d.statut,
            d.date_debut::text as "dateDebut", d.demi_journee_debut as "demiJourneeDebut",
            d.date_fin::text as "dateFin", d.demi_journee_fin as "demiJourneeFin", d.nb_heures as "nbHeures"
       from public.gta_demandes d
       join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur
      where d.statut = any ($1::text[]) and d.date_debut <= $3::date and d.date_fin >= $2::date
        and ${PRESENT} and ($4::text is null or c.code_service = $4)`,
    [statuts, debut, fin, service],
  );
  return rows.map((r) => ({ ...r, nbHeures: r.nbHeures === null ? null : Number(r.nbHeures) }));
}

/** Dernières régularisations de soldes, les plus récentes d'abord. */
export async function lireRegularisations(limite = 10): Promise<Regularisation[]> {
  const { rows } = await db().query<{
    id: string;
    prenom: string;
    nom: string;
    compteur: Compteur;
    ancienne: string;
    nouvelle: string;
    motif: string;
    aPrenom: string | null;
    aNom: string | null;
    le: Date;
  }>(
    `select g.id, c.prenom, c.nom, g.compteur, g.ancienne_valeur as ancienne, g.nouvelle_valeur as nouvelle, g.motif,
            a.prenom as "aPrenom", a.nom as "aNom", g.created_at as le
       from public.gta_regularisations g
       join public.collaborateurs c on c.id_collaborateur = g.id_collaborateur
       left join public.collaborateurs a on a.id_collaborateur = g.id_auteur
      order by g.created_at desc, g.id desc
      limit $1`,
    [limite],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    salarie: nomComplet(r.prenom, r.nom),
    compteur: r.compteur,
    ancienne: Number(r.ancienne),
    nouvelle: Number(r.nouvelle),
    motif: r.motif,
    auteur: r.aPrenom && r.aNom ? nomComplet(r.aPrenom, r.aNom) : null,
    le: r.le.toISOString(),
  }));
}
