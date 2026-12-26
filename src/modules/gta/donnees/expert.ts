import "server-only";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { EN_POSTE } from "@/core/auth/session";
import { bornesMois } from "./calendrier";
import { SQL_ANNULATION, SQL_JUSTIFICATIF } from "./lecture";
import type {
  Annulation,
  Compteur,
  DemandeAValider,
  DemandeEquipe,
  InfoJustificatif,
  Regularisation,
  SalarieEquipe,
  Statut,
  TypeDemande,
} from "./types";

/*
 * Lectures de l'Espace Expert. `idManager` borne le périmètre : un manager ne voit que ses subordonnés
 * directs (`c.id_manager = idManager`) ; `null` (RH / Admin) = toute l'entreprise. Voir `droits.ts`.
 */

const nomComplet = (prenom: string, nom: string) => `${prenom} ${nomPropre(nom)}`;

/** File de validation : demandes EN_ATTENTE et demandes d'annulation en cours du périmètre, les plus anciennes d'abord. */
export async function lireFileAttente(idManager: number | null): Promise<DemandeAValider[]> {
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
    justificatif: InfoJustificatif | null;
    annulation: Annulation | null;
    annulationsPassees: Annulation[];
  }>(
    `select d.id, d.type_demande as type, d.date_debut::text as "dateDebut", d.demi_journee_debut as "demiJourneeDebut",
            d.date_fin::text as "dateFin", d.demi_journee_fin as "demiJourneeFin", d.nb_jours_ouvres as "nbJoursOuvres",
            d.nb_heures as "nbHeures", d.statut, d.commentaire, d.motif_refus as "motifRefus", d.created_at as "creeLe",
            c.id_collaborateur as "idCollaborateur", c.prenom, c.nom, c.code_service as "codeService",
            m.prenom as "mPrenom", m.nom as "mNom", ${SQL_JUSTIFICATIF}, ${SQL_ANNULATION}
       from public.gta_demandes d
       join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur
       left join public.collaborateurs m on m.id_collaborateur = c.id_manager
       left join public.gta_annulations x on x.id_demande = d.id and x.statut = 'EN_ATTENTE'
      where (d.statut = 'EN_ATTENTE' or (d.statut = 'VALIDEE' and x.id is not null)) and ($1::int is null or c.id_manager = $1)
      order by coalesce(x.demandee_le, d.created_at), d.id`,
    [idManager],
  );
  return rows.map(({ mPrenom, mNom, nbJoursOuvres, nbHeures, creeLe, ...l }) => ({
    ...l,
    nbJoursOuvres: Number(nbJoursOuvres),
    nbHeures: nbHeures === null ? null : Number(nbHeures),
    creeLe: creeLe.toISOString(),
    manager: mPrenom && mNom ? nomComplet(mPrenom, mNom) : null,
  }));
}

/** Services ayant au moins un salarié présent dans le périmètre. */
export async function lireServices(idManager: number | null): Promise<string[]> {
  const { rows } = await db().query<{ code: string }>(
    `select distinct c.code_service as code from public.collaborateurs c
      where ${EN_POSTE} and ($1::int is null or c.id_manager = $1) order by 1`,
    [idManager],
  );
  return rows.map((r) => r.code);
}

/** Salariés présents du périmètre (filtrés par service si demandé), triés par nom, avec leurs soldes. */
export async function lireEquipe(service: string | null, idManager: number | null): Promise<SalarieEquipe[]> {
  const { rows } = await db().query<{
    id: number;
    prenom: string;
    nom: string;
    codeService: string;
    cp: string;
    rtt: string;
    recup: string;
    repos: boolean;
    typeContrat: string | null;
    finContrat: string | null;
  }>(
    `select c.id_collaborateur as id, c.prenom, c.nom, c.code_service as "codeService",
            c.type_contrat as "typeContrat", c.date_fin_contrat::text as "finContrat",
            c.solde_cp as cp, c.solde_rtt as rtt, coalesce(r.solde_heures_recup, 0) as recup,
            -- Droits RTT / JDR : cycle actuel qui en acquiert, ou reliquat d'un ancien cycle (false en 35h).
            (coalesce(g.rtt_annuels, 0) > 0 or coalesce(g.est_forfait_jours, false)
             or exists (select 1 from public.gta_compteurs_repos t
                         where t.id_collaborateur = c.id_collaborateur and t.perdu is null
                           and t.acquis + t.ajustement - t.consomme > 0)) as repos
       from public.collaborateurs c
       left join public.gta_compteurs_recup r on r.id_collaborateur = c.id_collaborateur
       left join public.gta_cycles_travail g on g.code = c.cycle_travail
      where ${EN_POSTE} and ($1::text is null or c.code_service = $1) and ($2::int is null or c.id_manager = $2)
      order by c.nom, c.prenom`,
    [service, idManager],
  );
  return rows.map((r) => ({ ...r, typeContrat: r.typeContrat ?? "", cp: Number(r.cp), rtt: Number(r.rtt), recup: Number(r.recup) }));
}

/** Demandes des salariés présents du périmètre qui touchent le mois, aux statuts demandés. */
export async function lireDemandesDuMois(
  mois: string,
  statuts: Statut[],
  service: string | null,
  idManager: number | null,
): Promise<DemandeEquipe[]> {
  const { debut, fin } = bornesMois(mois);
  return lireDemandesPeriode(debut, fin, statuts, service, idManager);
}

/** Demandes des salariés présents du périmètre qui touchent la période [debut, fin] (« AAAA-MM-JJ »), aux statuts demandés. */
export async function lireDemandesPeriode(
  debut: string,
  fin: string,
  statuts: Statut[],
  service: string | null,
  idManager: number | null,
): Promise<DemandeEquipe[]> {
  const { rows } = await db().query<Omit<DemandeEquipe, "nbHeures"> & { nbHeures: string | null }>(
    `select d.id, d.id_collaborateur as "idCollaborateur", d.type_demande as type, d.statut,
            d.date_debut::text as "dateDebut", d.demi_journee_debut as "demiJourneeDebut",
            d.date_fin::text as "dateFin", d.demi_journee_fin as "demiJourneeFin", d.nb_heures as "nbHeures"
       from public.gta_demandes d
       join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur
      where d.statut = any ($1::text[]) and d.date_debut <= $3::date and d.date_fin >= $2::date
        and ${EN_POSTE} and ($4::text is null or c.code_service = $4) and ($5::int is null or c.id_manager = $5)`,
    [statuts, debut, fin, service, idManager],
  );
  return rows.map((r) => ({ ...r, nbHeures: r.nbHeures === null ? null : Number(r.nbHeures) }));
}

/** Dernières régularisations de soldes du périmètre, les plus récentes d'abord. */
export async function lireRegularisations(idManager: number | null, limite = 10): Promise<Regularisation[]> {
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
      where ($2::int is null or c.id_manager = $2)
      order by g.created_at desc, g.id desc
      limit $1`,
    [limite, idManager],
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
