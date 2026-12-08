import "server-only";
import { db } from "@/core/db";
import { nomPropre, service } from "@/core/auth/identite";
import { VISIBLE } from "./offres";
import {
  LIBELLES_STATUT,
  STATUTS_ARCHIVE,
  STATUTS_COOPTATION,
  type CandidatureResume,
  type CooptationEquipe,
  type CooptationProduction,
  type LigneExport,
  type MaCooptation,
  type StatutCooptation,
} from "./types";

const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;
const nomComplet = (prenom: string, nom: string) => `${prenom} ${nomPropre(nom)}`;
/** Littéral SQL des statuts finaux (archive), tiré de la liste TypeScript. */
const ARCHIVE_SQL = `(${STATUTS_ARCHIVE.map((s) => `'${s}'`).join(", ")})`;

/**
 * L1-06 corrigé par la recette (C-35 à C-38) : le salarié ne voit ni le statut ni le suivi de sa cooptation,
 * seulement si elle est en cours ou terminée (archive). Aucune colonne confidentielle n'est lue.
 */
export async function lireMesCooptations(idCoopteur: number): Promise<MaCooptation[]> {
  const { rows } = await db().query<MaCooptation & { prenom: string; nom: string }>(
    `select k.id::int as id, k.id_offre::int as "idOffre", o.intitule as "intituleOffre",
            k.candidat_prenom as prenom, k.candidat_nom as nom, k.depose_le::text as "deposeLe",
            k.statut in ${ARCHIVE_SQL} as archivee
       from public.recrutement_cooptations k
       join public.recrutement_offres o on o.id = k.id_offre
      where k.id_coopteur = $1
      order by k.depose_le desc`,
    [idCoopteur],
  );
  return rows.map(({ prenom, nom, ...r }) => ({ ...r, candidat: `${prenom} ${nom}` }));
}

/**
 * Recette C-35 : le manager du poste (`recrutement_offres.id_manager`) suit l'état des cooptations de ses offres.
 * Ni coordonnées, ni évaluation, ni motif : ces informations restent au profil recrutement.
 */
export async function lireCooptationsEquipe(idManager: number): Promise<CooptationEquipe[]> {
  const { rows } = await db().query<CooptationEquipe & { prenom: string; nom: string; prenomC: string; nomC: string }>(
    `select k.id::int as id, o.intitule as "intituleOffre", k.candidat_prenom as prenom, k.candidat_nom as nom,
            c.prenom as "prenomC", c.nom as "nomC", k.depose_le::text as "deposeLe", k.statut
       from public.recrutement_cooptations k
       join public.recrutement_offres o on o.id = k.id_offre
       join public.collaborateurs c on c.id_collaborateur = k.id_coopteur
      where o.id_manager = $1 and k.anonymisee_le is null
      order by k.depose_le desc
      limit 500`,
    [idManager],
  );
  return rows.map(({ prenom, nom, prenomC, nomC, ...r }) => ({ ...r, candidat: `${prenom} ${nom}`, coopteur: nomComplet(prenomC, nomC) }));
}

export type FiltresCooptations = {
  offre: number | null;
  statut: StatutCooptation | null;
  du: string | null;
  au: string | null;
  /** « doublons » : personnes déjà candidates ou déjà recommandées ; « recrutes » : cooptations abouties (Retenue). */
  vue: "doublons" | "recrutes" | null;
  /** Recette C-09 : en cours (par défaut) ou archives (Retenue, Non retenue, Recrutement clôturé). */
  archive: boolean;
};

export const lireFiltresCooptations = (p: { offre?: string; statut?: string; du?: string; au?: string; filtre?: string; archive?: string }): FiltresCooptations => {
  const offre = Number(p.offre);
  return {
    offre: Number.isSafeInteger(offre) && offre > 0 ? offre : null,
    statut: (STATUTS_COOPTATION as readonly string[]).includes(p.statut ?? "") ? (p.statut as StatutCooptation) : null,
    du: DATE_ISO.test(p.du ?? "") ? p.du! : null,
    au: DATE_ISO.test(p.au ?? "") ? p.au! : null,
    vue: p.filtre === "doublons" || p.filtre === "recrutes" ? p.filtre : null,
    archive: p.archive === "1",
  };
};

/**
 * Doublons (L1-G08), calculés à la lecture : même offre, même e-mail ou même prénom + nom (sans accents ni casse).
 * Une candidature issue de cette même cooptation n'est pas un doublon.
 */
const DEJA_CANDIDAT = `exists (select 1 from public.recrutement_candidatures d
   where d.id_offre = k.id_offre and (d.email = k.candidat_email or d.cle_nom = k.cle_nom)
     and d.id_cooptation is distinct from k.id)`;
const DEJA_COOPTE = `exists (select 1 from public.recrutement_cooptations a
   where a.id_offre = k.id_offre and a.id <> k.id and a.anonymisee_le is null
     and (a.candidat_email = k.candidat_email or a.cle_nom = k.cle_nom))`;

const COLONNES = `k.id::int as id, k.id_offre::int as "idOffre", o.reference as "referenceOffre", o.intitule as "intituleOffre",
  ${VISIBLE} as "offreVisible",
  c.id_collaborateur as "idCoopteur", c.prenom as "prenomCoopteur", c.nom as "nomCoopteur", c.code_service as "serviceCoopteur",
  k.candidat_prenom as "candidatPrenom", k.candidat_nom as "candidatNom", k.candidat_email as "candidatEmail",
  k.candidat_telephone as "candidatTelephone", k.candidat_linkedin as "candidatLinkedin",
  k.relation, k.relation_precision as "relationPrecision", k.motivation, k.commentaire, k.statut, k.evaluation,
  k.motif_refus as "motifRefus", k.message_coopteur as "messageCoopteur", k.message_envoye_le::text as "messageEnvoyeLe",
  k.id_candidature::int as "idCandidature", ${DEJA_CANDIDAT} as "dejaCandidat", ${DEJA_COOPTE} as "dejaCoopte",
  exists (select 1 from public.recrutement_cv v where v.id_cooptation = k.id) as "aUnCv",
  k.offre_eligible_prime as "offreEligiblePrime", k.prime_montant::float8 as "primeMontant", k.date_prise_poste::text as "datePrisePoste",
  k.information_attestee as "informationAttestee", k.depose_le::text as "deposeLe", k.dernier_contact_le::text as "dernierContactLe",
  (k.dernier_contact_le + make_interval(months => $1::int))::date::text as "conserverJusquau",
  k.anonymisee_le is not null as anonymisee`;

type Ligne = Omit<CooptationProduction, "coopteur" | "candidat"> & {
  idCoopteur: number; prenomCoopteur: string; nomCoopteur: string; serviceCoopteur: string;
  candidatPrenom: string; candidatNom: string; candidatEmail: string; candidatTelephone: string | null; candidatLinkedin: string | null;
};

const versCooptation = ({
  idCoopteur, prenomCoopteur, nomCoopteur, serviceCoopteur,
  candidatPrenom, candidatNom, candidatEmail, candidatTelephone, candidatLinkedin, ...l
}: Ligne): CooptationProduction => ({
  ...l,
  coopteur: { id: idCoopteur, prenom: prenomCoopteur, nom: nomCoopteur, codeService: serviceCoopteur },
  candidat: { prenom: candidatPrenom, nom: candidatNom, email: candidatEmail, telephone: candidatTelephone, linkedin: candidatLinkedin },
});

/** Conditions communes de la liste et de l'export : 7 paramètres (portefeuille puis filtres) à partir de `$n`. */
const conditions = (n: number) => {
  const [p, offre, statut, du, au, vue, archive] = [0, 1, 2, 3, 4, 5, 6].map((i) => `$${n + i}`);
  return `(${p}::int is null or o.id_charge_recrutement = ${p})
  and (${offre}::bigint is null or k.id_offre = ${offre})
  and (${statut}::text is null or k.statut = ${statut})
  and (${du}::date is null or (k.depose_le at time zone 'Europe/Paris')::date >= ${du})
  and (${au}::date is null or (k.depose_le at time zone 'Europe/Paris')::date <= ${au})
  and (${vue}::text is null
       or (${vue} = 'doublons' and (${DEJA_CANDIDAT} or ${DEJA_COOPTE}))
       or (${vue} = 'recrutes' and k.statut = 'RETENUE'))
  and (${archive}::boolean is null or (k.statut in ${ARCHIVE_SQL}) = ${archive})`;
};

/**
 * Archive : la liste filtre en cours / archives, sauf si un statut précis est demandé (il prime).
 * L'export ignore ce partage (`toutes`) : le suivi de la prime porte surtout sur les cooptations archivées (Retenue).
 */
const valeurs = (portefeuille: number | null, f: FiltresCooptations, toutes = false) => [
  portefeuille, f.offre, f.statut, f.du, f.au, f.vue, f.statut || toutes ? null : f.archive,
];

/** L1-G05 : cooptations reçues du périmètre, filtrables par offre, statut, période, en cours ou archives. */
export async function lireCooptationsProduction(f: FiltresCooptations, portefeuille: number | null, retention: number): Promise<CooptationProduction[]> {
  const { rows } = await db().query<Ligne>(
    `select ${COLONNES}
       from public.recrutement_cooptations k
       join public.recrutement_offres o on o.id = k.id_offre
       join public.collaborateurs c on c.id_collaborateur = k.id_coopteur
      where ${conditions(2)}
      order by k.depose_le desc
      limit 500`,
    [retention, ...valeurs(portefeuille, f)],
  );
  return rows.map(versCooptation);
}

export async function lireCooptationProduction(id: number, portefeuille: number | null, retention: number): Promise<CooptationProduction | null> {
  const { rows } = await db().query<Ligne>(
    `select ${COLONNES}
       from public.recrutement_cooptations k
       join public.recrutement_offres o on o.id = k.id_offre
       join public.collaborateurs c on c.id_collaborateur = k.id_coopteur
      where k.id = $3 and ($2::int is null or o.id_charge_recrutement = $2)`,
    [retention, portefeuille, id],
  );
  return rows[0] ? versCooptation(rows[0]) : null;
}

/** Indicateurs du périmètre (repris par le futur tableau de bord du Lot 2, L2-T01). */
export async function lireIndicateurs(portefeuille: number | null) {
  const { rows } = await db().query<{ total: number; aTraiter: number; transformees: number; recrutees: number; archivees: number }>(
    `select count(*)::int as total,
            count(*) filter (where k.statut = 'RECUE')::int as "aTraiter",
            count(k.id_candidature)::int as transformees,
            count(*) filter (where k.statut = 'RETENUE')::int as recrutees,
            count(*) filter (where k.statut in ${ARCHIVE_SQL})::int as archivees
       from public.recrutement_cooptations k
       join public.recrutement_offres o on o.id = k.id_offre
      where ($1::int is null or o.id_charge_recrutement = $1)`,
    [portefeuille],
  );
  return rows[0];
}

/** L1-G10 : lignes de l'export, mêmes filtres que la liste. Aucune évaluation ni motif de refus. */
export async function lireExport(f: FiltresCooptations, portefeuille: number | null): Promise<LigneExport[]> {
  const { rows } = await db().query<{
    id: number; deposeLe: string; referenceOffre: string; intituleOffre: string; codeService: string;
    matricule: number; prenomCoopteur: string; nomCoopteur: string; candidatPrenom: string; candidatNom: string;
    email: string; relation: string; precision: string | null; statut: StatutCooptation; idCandidature: number | null;
    offreEligiblePrime: boolean; primeMontant: number | null; datePrisePoste: string | null;
  }>(
    `select k.id::int as id, to_char(k.depose_le at time zone 'Europe/Paris', 'YYYY-MM-DD') as "deposeLe",
            o.reference as "referenceOffre", o.intitule as "intituleOffre", o.code_service as "codeService",
            c.id_collaborateur as matricule, c.prenom as "prenomCoopteur", c.nom as "nomCoopteur",
            k.candidat_prenom as "candidatPrenom", k.candidat_nom as "candidatNom", k.candidat_email as email,
            k.relation, k.relation_precision as precision, k.statut, k.id_candidature::int as "idCandidature",
            k.offre_eligible_prime as "offreEligiblePrime", k.prime_montant::float8 as "primeMontant",
            k.date_prise_poste::text as "datePrisePoste"
       from public.recrutement_cooptations k
       join public.recrutement_offres o on o.id = k.id_offre
       join public.collaborateurs c on c.id_collaborateur = k.id_coopteur
      where ${conditions(1)}
      order by k.depose_le`,
    valeurs(portefeuille, f, true),
  );
  return rows.map((r) => ({
    id: r.id,
    deposeLe: r.deposeLe,
    referenceOffre: r.referenceOffre,
    intituleOffre: r.intituleOffre,
    service: service(r.codeService).libelle,
    matriculeCoopteur: r.matricule,
    coopteur: nomComplet(r.prenomCoopteur, r.nomCoopteur),
    candidat: `${r.candidatPrenom} ${r.candidatNom}`,
    emailCandidat: r.email,
    relation: r.precision ? `${r.relation} : ${r.precision}` : r.relation,
    statut: LIBELLES_STATUT[r.statut],
    idCandidature: r.idCandidature,
    offreEligiblePrime: r.offreEligiblePrime,
    primeMontant: r.primeMontant,
    datePrisePoste: r.datePrisePoste,
  }));
}

/** Socle Lot 2 : candidatures du périmètre, avec le salarié à l'origine pour celles issues d'une cooptation. */
export async function lireCandidatures(portefeuille: number | null): Promise<CandidatureResume[]> {
  const { rows } = await db().query<CandidatureResume & { prenomCoopteur: string | null; nomCoopteur: string | null; prenom: string; nom: string }>(
    `select d.id::int as id, o.reference as "referenceOffre", o.intitule as "intituleOffre", d.prenom, d.nom, d.source,
            c.prenom as "prenomCoopteur", c.nom as "nomCoopteur", d.id_cooptation::int as "idCooptation",
            d.statut, d.created_at::text as "creeLe"
       from public.recrutement_candidatures d
       join public.recrutement_offres o on o.id = d.id_offre
       left join public.collaborateurs c on c.id_collaborateur = d.id_coopteur
      where ($1::int is null or o.id_charge_recrutement = $1)
      order by d.created_at desc
      limit 500`,
    [portefeuille],
  );
  return rows.map(({ prenomCoopteur, nomCoopteur, prenom, nom, ...r }) => ({
    ...r,
    candidat: `${prenom} ${nom}`,
    coopteur: prenomCoopteur && nomCoopteur ? nomComplet(prenomCoopteur, nomCoopteur) : null,
  }));
}
