import "server-only";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import type { AccesRecrutement } from "./droits";
import { lireParametresPilotage } from "./parametresPilotage";
import { lirePerimetre } from "./perimetre";
import { LIBELLES_STATUT_CANDIDATURE, STATUTS_CANDIDATURE, type StatutCandidature } from "./types";
import {
  PRIORITES,
  STATUTS_DEMANDE,
  type DemandeDetail,
  type DemandeResume,
  type FiltresDemandes,
  type Priorite,
  type Processus,
  type StatutDemande,
} from "./typesPilotage";

/*
 * Lectures des demandes de recrutement et des processus (L2-B, L2-M, L2-D). Le périmètre est toujours
 * appliqué en SQL :
 *   - manager : demandes dont il est l'auteur ou dont l'équipe appartient à son périmètre hiérarchique ;
 *   - profil recrutement : toutes les demandes envoyées (jamais les brouillons d'un manager), ou son
 *     portefeuille (demandes qui lui sont affectées ou pas encore affectées) en mode PORTEFEUILLE.
 */

const nom = (prenom: string | null, n: string | null) => (prenom && n ? `${prenom} ${nomPropre(n)}` : null);
const JOURS = (col: string) => `greatest(0, floor(extract(epoch from (now() - ${col})) / 86400))::int`;

const COLONNES = `d.id::int as id, d.reference, d.intitule, d.code_service as "codeService", d.type_contrat as "typeContrat",
  d.nb_postes as "nbPostes", d.priorite, d.statut, d.id_demandeur as "idDemandeur", de.prenom as "prenomDemandeur", de.nom as "nomDemandeur",
  d.id_manager_equipe as "idManagerEquipe", me.prenom as "prenomEquipe", me.nom as "nomEquipe", ch.prenom as "prenomCharge", ch.nom as "nomCharge",
  d.created_at::text as "creeLe", d.soumise_le::text as "soumiseLe", d.derniere_action_le::text as "derniereActionLe",
  ${JOURS("d.derniere_action_le")} as "joursSansAction",
  (select o.id::int from public.recrutement_offres o where o.id_demande = d.id order by o.id desc limit 1) as "idOffre"`;

const JOINTURES = `join public.collaborateurs de on de.id_collaborateur = d.id_demandeur
  join public.collaborateurs me on me.id_collaborateur = d.id_manager_equipe
  left join public.collaborateurs ch on ch.id_collaborateur = d.id_charge`;

type Ligne = Omit<DemandeResume, "demandeur" | "managerEquipe" | "charge" | "enRetard"> & {
  prenomDemandeur: string;
  nomDemandeur: string;
  prenomEquipe: string;
  nomEquipe: string;
  prenomCharge: string | null;
  nomCharge: string | null;
};

function versResume(l: Ligne, seuil: number): DemandeResume {
  const { prenomDemandeur, nomDemandeur, prenomEquipe, nomEquipe, prenomCharge, nomCharge, ...r } = l;
  return {
    ...r,
    demandeur: nom(prenomDemandeur, nomDemandeur)!,
    managerEquipe: nom(prenomEquipe, nomEquipe)!,
    charge: nom(prenomCharge, nomCharge),
    enRetard: (["SOUMISE", "EN_ATTENTE_VALIDATION", "ANALYSE_RH"] as StatutDemande[]).includes(r.statut) && r.joursSansAction >= seuil,
  };
}

const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;
const lireId = (v?: string) => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

export const lireFiltresDemandes = (p: { service?: string; manager?: string; statut?: string; priorite?: string; du?: string; au?: string }): FiltresDemandes => ({
  service: p.service && /^[A-Z]{2,10}$/.test(p.service) ? p.service : null,
  manager: lireId(p.manager),
  statut: (STATUTS_DEMANDE as readonly string[]).includes(p.statut ?? "") ? (p.statut as StatutDemande) : null,
  priorite: (PRIORITES as readonly string[]).includes(p.priorite ?? "") ? (p.priorite as Priorite) : null,
  du: DATE_ISO.test(p.du ?? "") ? p.du! : null,
  au: DATE_ISO.test(p.au ?? "") ? p.au! : null,
});

/** Onglet Besoin : demandes du manager (son périmètre) ou, pour un non-manager (RH), ses propres demandes. */
export async function lireMesDemandes(a: AccesRecrutement): Promise<DemandeResume[]> {
  const perimetre = a.manager ? await lirePerimetre(a.utilisateur.id) : [a.utilisateur.id];
  const { seuilDemandeJours } = await lireParametresPilotage();
  const { rows } = await db().query<Ligne>(
    `select ${COLONNES} from public.recrutement_demandes d ${JOINTURES}
      where (d.id_demandeur = $1 or d.id_manager_equipe = any($2::int[]))
        and (d.statut <> 'BROUILLON' or d.id_demandeur = $1)
      order by case d.statut when 'COMPLEMENT' then 0 when 'REFUSEE' then 1 when 'BROUILLON' then 2 else 3 end, d.updated_at desc
      limit 300`,
    [a.utilisateur.id, perimetre],
  );
  return rows.map((l) => versResume(l, seuilDemandeJours));
}

/** Profil recrutement : demandes envoyées, filtrées (L2-D01). */
export async function lireDemandesRh(f: FiltresDemandes, a: AccesRecrutement): Promise<DemandeResume[]> {
  const { seuilDemandeJours } = await lireParametresPilotage();
  const { rows } = await db().query<Ligne>(
    `select ${COLONNES} from public.recrutement_demandes d ${JOINTURES}
      where d.statut <> 'BROUILLON'
        and ($1::int is null or d.id_charge = $1 or d.id_charge is null)
        and ($2::text is null or d.code_service = $2)
        and ($3::int is null or d.id_manager_equipe = $3 or d.id_demandeur = $3)
        and ($4::text is null or d.statut = $4)
        and ($5::text is null or d.priorite = $5)
        and ($6::date is null or d.created_at >= $6::date)
        and ($7::date is null or d.created_at < $7::date + 1)
      order by case when d.statut in ('SOUMISE', 'EN_ATTENTE_VALIDATION', 'ANALYSE_RH') then 0 else 1 end,
               case d.priorite when 'URGENTE' then 0 when 'HAUTE' then 1 when 'NORMALE' then 2 else 3 end, d.derniere_action_le
      limit 500`,
    [a.idPortefeuille, f.service, f.manager, f.statut, f.priorite, f.du, f.au],
  );
  return rows.map((l) => versResume(l, seuilDemandeJours));
}

/** Managers ayant émis au moins une demande (filtre de la liste RH). */
export async function lireManagersDemandes(): Promise<{ id: number; nom: string }[]> {
  const { rows } = await db().query<{ id: number; prenom: string; nom: string }>(
    `select distinct c.id_collaborateur as id, c.prenom, c.nom from public.recrutement_demandes d
       join public.collaborateurs c on c.id_collaborateur = d.id_manager_equipe where d.statut <> 'BROUILLON' order by c.nom`,
  );
  return rows.map((r) => ({ id: r.id, nom: nom(r.prenom, r.nom)! }));
}

/**
 * Détail d'une demande. `rh` : vue profil recrutement (portefeuille éventuel) ; sinon vue manager, limitée
 * à son périmètre (et à ses propres brouillons).
 */
export async function lireDemande(id: number, a: AccesRecrutement, rh: boolean): Promise<DemandeDetail | null> {
  const perimetre = rh ? [] : a.manager ? await lirePerimetre(a.utilisateur.id) : [a.utilisateur.id];
  const { seuilDemandeJours } = await lireParametresPilotage();
  const { rows } = await db().query<
    Ligne & Omit<DemandeDetail, keyof DemandeResume | "decideur" | "offres" | "analyse"> & { prenomDecideur: string | null; nomDecideur: string | null }
  >(
    `select ${COLONNES}, d.lieu, d.motif, d.motif_precision as "motifPrecision", d.date_prise_poste::text as "datePrisePoste",
            d.missions, d.competences, d.qualifications, d.niveau_experience as "niveauExperience", d.justification, d.informations,
            d.commentaire_rh as "commentaireRh", d.reponse_manager as "reponseManager", d.id_charge as "idCharge",
            d.decidee_le::text as "decideeLe", dc.prenom as "prenomDecideur", dc.nom as "nomDecideur"
       from public.recrutement_demandes d ${JOINTURES}
       left join public.collaborateurs dc on dc.id_collaborateur = d.id_decideur
      where d.id = $1
        and (case when $2::boolean
                  then d.statut <> 'BROUILLON' and ($3::int is null or d.id_charge = $3 or d.id_charge is null)
                  else (d.id_demandeur = $4 or d.id_manager_equipe = any($5::int[])) and (d.statut <> 'BROUILLON' or d.id_demandeur = $4) end)`,
    [id, rh, a.idPortefeuille, a.utilisateur.id, perimetre],
  );
  const l = rows[0];
  if (!l) return null;
  const [offres, analyse] = await Promise.all([
    db().query<{ id: number; reference: string; statut: DemandeDetail["offres"][number]["statut"] }>(
      "select id::int as id, reference, statut from public.recrutement_offres where id_demande = $1 order by id",
      [id],
    ),
    db().query<{ id: number; statut: NonNullable<DemandeDetail["analyse"]>["statut"]; demandeeLe: string; prenom: string | null; nom: string | null; resultat: unknown }>(
      `select a.id::int as id, a.statut, a.demandee_le::text as "demandeeLe", c.prenom, c.nom, a.resultat
         from public.recrutement_analyses_compatibilite a left join public.collaborateurs c on c.id_collaborateur = a.demandee_par
        where a.id_demande = $1 order by a.demandee_le desc limit 1`,
      [id],
    ),
  ]);
  const { prenomDecideur, nomDecideur, ...reste } = l;
  const an = analyse.rows[0];
  return {
    ...versResume(reste as Ligne, seuilDemandeJours),
    ...(reste as unknown as DemandeDetail),
    demandeur: nom(l.prenomDemandeur, l.nomDemandeur)!,
    managerEquipe: nom(l.prenomEquipe, l.nomEquipe)!,
    charge: nom(l.prenomCharge, l.nomCharge),
    enRetard: versResume(reste as Ligne, seuilDemandeJours).enRetard,
    decideur: nom(prenomDecideur, nomDecideur),
    offres: offres.rows,
    analyse: an ? { id: an.id, statut: an.statut, demandeeLe: an.demandeeLe, demandeePar: nom(an.prenom, an.nom), resultat: an.resultat } : null,
  };
}

// ------------------------------------------------------------------------------------------------
// Processus (L2-D04, L2-M01/M02) : une ligne par offre, plus les demandes validées sans offre.
// ------------------------------------------------------------------------------------------------

type LigneProcessus = Omit<Processus, "manager" | "charge" | "enRetard" | "etape" | "prochaineAction" | "actionManager" | "cle"> & {
  prenomManager: string | null;
  nomManager: string | null;
  prenomCharge: string | null;
  nomCharge: string | null;
  etapeMax: StatutCandidature | null;
  entretienManager: boolean;
  nbRecues: number;
};

const SQL_PROCESSUS = `
  with stats as (
    select k.id_offre, count(*)::int as nb,
           count(*) filter (where k.statut not in ('FINALISEE', 'REFUSEE'))::int as en_cours,
           count(*) filter (where k.statut = 'FINALISEE')::int as finalisees,
           count(*) filter (where k.statut = 'RECUE')::int as recues,
           max(array_position($ETAPES::text[], k.statut)) filter (where k.statut not in ('FINALISEE', 'REFUSEE')) as rang,
           max(k.etape_changee_le) as derniere
      from public.recrutement_candidatures k where k.fusionnee_dans is null group by k.id_offre
  ), lignes as (
    select 'O' || o.id as cle, d.id::int as "idDemande", d.reference as "referenceDemande", o.id::int as "idOffre", o.reference as "referenceOffre",
           o.intitule, o.code_service as "codeService", coalesce(d.id_manager_equipe, o.id_manager) as "idManager",
           coalesce(o.id_charge_recrutement, d.id_charge) as id_charge, d.statut as "statutDemande", o.statut as "statutOffre",
           coalesce(d.priorite, 'NORMALE') as priorite, coalesce(d.created_at, o.created_at)::text as "creeLe",
           greatest(o.updated_at, d.derniere_action_le, s.derniere) as derniere,
           coalesce(s.nb, 0) as "nbCandidatures", coalesce(s.en_cours, 0) as "nbEnCours", coalesce(s.finalisees, 0) as "nbFinalisees",
           coalesce(s.recues, 0) as "nbRecues", ($ETAPES::text[])[s.rang] as "etapeMax",
           exists (select 1 from public.recrutement_entretiens e join public.recrutement_candidatures k on k.id = e.id_candidature
                    join public.recrutement_entretien_intervenants i on i.id_entretien = e.id
                   where k.id_offre = o.id and e.statut = 'PROGRAMME' and i.id_collaborateur = coalesce(d.id_manager_equipe, o.id_manager)
                     and i.saisi_le is null) as "entretienManager"
      from public.recrutement_offres o
      left join public.recrutement_demandes d on d.id = o.id_demande
      left join stats s on s.id_offre = o.id
    union all
    select 'D' || d.id, d.id::int, d.reference, null, null, d.intitule, d.code_service, d.id_manager_equipe, d.id_charge, d.statut, null,
           d.priorite, d.created_at::text, d.derniere_action_le, 0, 0, 0, 0, null, false
      from public.recrutement_demandes d
     where d.statut = 'VALIDEE' and not exists (select 1 from public.recrutement_offres o where o.id_demande = d.id)
  )
  select l.cle, l.id_charge as "idCharge", l."idDemande", l."referenceDemande", l."idOffre", l."referenceOffre", l.intitule, l."codeService", l."idManager",
         ma.prenom as "prenomManager", ma.nom as "nomManager", ch.prenom as "prenomCharge", ch.nom as "nomCharge",
         l."statutDemande", l."statutOffre", l.priorite, l."creeLe", l.derniere::text as "derniereActionLe",
         ${JOURS("l.derniere")} as "joursSansAction", l."nbCandidatures", l."nbEnCours", l."nbFinalisees", l."nbRecues",
         l."etapeMax", l."entretienManager"
    from lignes l
    left join public.collaborateurs ma on ma.id_collaborateur = l."idManager"
    left join public.collaborateurs ch on ch.id_collaborateur = l.id_charge`;

/**
 * Processus visibles : `perimetre` (manager) ou portefeuille (`idCharge`) ; `enCours` exclut les offres clôturées.
 */
export async function lireProcessus(o: { perimetre?: number[]; idCharge?: number | null; enCours?: boolean; idManagerConnecte?: number }): Promise<Processus[]> {
  const { seuilProcessusJours } = await lireParametresPilotage();
  const { rows } = await db().query<LigneProcessus & { cle: string }>(
    `select * from (${SQL_PROCESSUS.replaceAll("$ETAPES", "$1")}) p
      where ($2::int[] is null or p."idManager" = any($2::int[]))
        and ($3::int is null or p."idCharge" = $3 or p."idCharge" is null)
        and (not $4::boolean or coalesce(p."statutOffre", 'BROUILLON') <> 'CLOTUREE')
      order by case p.priorite when 'URGENTE' then 0 when 'HAUTE' then 1 when 'NORMALE' then 2 else 3 end, p."derniereActionLe"
      limit 500`,
    [STATUTS_CANDIDATURE as readonly string[], o.perimetre ?? null, o.idCharge ?? null, o.enCours ?? true],
  );
  return rows.map(({ prenomManager, nomManager, prenomCharge, nomCharge, etapeMax, entretienManager, nbRecues, ...p }) => {
    const ouvert = p.statutOffre !== "CLOTUREE";
    let prochaineAction = "—";
    let actionManager = false;
    if (!p.idOffre) prochaineAction = "Créer et publier l’offre (RH)";
    else if (p.statutOffre === "BROUILLON") prochaineAction = "Publier l’offre (RH)";
    else if (p.statutOffre === "SUSPENDUE") prochaineAction = "Reprendre la diffusion (RH)";
    else if (p.statutOffre === "CLOTUREE") prochaineAction = p.nbFinalisees ? "Recrutement finalisé" : "Recrutement clôturé";
    else if (entretienManager) {
      prochaineAction = o.idManagerConnecte ? "Votre disponibilité pour l’entretien manager" : "Entretien manager à tenir (manager)";
      actionManager = true;
    } else if (etapeMax === "ENTRETIEN_MANAGER" || etapeMax === "DECISION") {
      prochaineAction = o.idManagerConnecte
        ? etapeMax === "DECISION" ? "Votre avis pour la décision finale" : "Organiser l’entretien manager"
        : etapeMax === "DECISION" ? "Décision finale avec le manager" : "Organiser l’entretien manager";
      actionManager = true;
    } else if (nbRecues) prochaineAction = `Présélectionner ${nbRecues} candidature(s) (RH)`;
    else if (!p.nbEnCours) prochaineAction = "Attendre des candidatures";
    else prochaineAction = "Faire avancer les candidatures (RH)";
    if (o.idManagerConnecte && p.idManager !== o.idManagerConnecte && !(o.perimetre ?? []).includes(p.idManager ?? -1)) actionManager = false;
    return {
      ...p,
      manager: nom(prenomManager, nomManager),
      charge: nom(prenomCharge, nomCharge),
      enRetard: ouvert && p.joursSansAction >= seuilProcessusJours,
      etape: etapeMax ? LIBELLES_STATUT_CANDIDATURE[etapeMax] : p.idOffre ? (p.nbFinalisees ? "Recrutement finalisé" : "Aucune candidature en cours") : "Offre à créer",
      prochaineAction,
      actionManager,
    };
  });
}
