import "server-only";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { lireParametres } from "./parametres";
import { montantPrime, TYPES_CONTRAT, type OffreProduction, type OffreSalarie, type StatutOffre, type TypeContrat } from "./types";
import type { OffreFiche } from "./typesPilotage";

/*
 * Lecture des offres (socle Lot 2). Une offre est visible dans l'écran salarié seulement si elle est
 * ouverte à la cooptation, publiée et dans sa période d'ouverture (dates facultatives, heure de Paris).
 * Lue à chaque requête : une offre ouverte, retirée, suspendue ou clôturée apparaît ou disparaît aussitôt.
 * La prime affichée (par personne, cooptant et coopté) suit les montants paramétrés : contrat ou poste de manager.
 */

export const AUJOURDHUI = "(now() at time zone 'Europe/Paris')::date";
export const VISIBLE = `(o.ouverte_cooptation and o.statut = 'PUBLIEE'
  and (o.cooptation_debut is null or o.cooptation_debut <= ${AUJOURDHUI})
  and (o.cooptation_fin is null or o.cooptation_fin >= ${AUJOURDHUI}))`;

const COLONNES_SALARIE = `o.id::int as id, o.reference, o.intitule, o.code_service as "codeService", o.lieu,
  o.type_contrat as "typeContrat", o.missions, o.competences, o.cooptation_fin::text as "cooptationFin",
  o.poste_manager as "posteManager"`;

type SansPrime<T> = Omit<T, "primeMontant">;

/** Ajoute le montant de la prime (par personne) selon les paramètres du module. */
async function avecPrime<T extends { typeContrat: TypeContrat; posteManager: boolean }>(lignes: T[]): Promise<(T & { primeMontant: number | null })[]> {
  const { primeMontants } = await lireParametres();
  return lignes.map((o) => ({ ...o, primeMontant: montantPrime(o, primeMontants) }));
}

export type FiltresOffres = { service: string | null; contrat: TypeContrat | null; lieu: string | null };

export const lireFiltresOffres = (p: { service?: string; contrat?: string; lieu?: string }): FiltresOffres => ({
  service: p.service && /^[A-Z]{2,10}$/.test(p.service) ? p.service : null,
  contrat: (TYPES_CONTRAT as readonly string[]).includes(p.contrat ?? "") ? (p.contrat as TypeContrat) : null,
  lieu: p.lieu && p.lieu.length <= 80 ? p.lieu : null,
});

/** L1-02 : offres ouvertes à la cooptation, filtrées par service, contrat et lieu. */
export async function lireOffresOuvertes(f: FiltresOffres): Promise<OffreSalarie[]> {
  const { rows } = await db().query<SansPrime<OffreSalarie>>(
    `select ${COLONNES_SALARIE} from public.recrutement_offres o
      where ${VISIBLE}
        and ($1::text is null or o.code_service = $1)
        and ($2::text is null or o.type_contrat = $2)
        and ($3::text is null or o.lieu = $3)
      order by o.cooptation_ouverte_le desc nulls last, o.id desc`,
    [f.service, f.contrat, f.lieu],
  );
  return avecPrime(rows);
}

/** Valeurs proposées dans les filtres : celles des offres actuellement ouvertes. */
export async function lireValeursFiltres(): Promise<{ services: string[]; lieux: string[] }> {
  const { rows } = await db().query<{ services: string[] | null; lieux: string[] | null }>(
    `select array_agg(distinct o.code_service order by o.code_service) as services,
            array_agg(distinct o.lieu order by o.lieu) as lieux
       from public.recrutement_offres o where ${VISIBLE}`,
  );
  return { services: rows[0]?.services ?? [], lieux: rows[0]?.lieux ?? [] };
}

/** L1-03 : fiche d'une offre ouverte ; `null` si elle n'est pas (ou plus) ouverte à la cooptation. */
export async function lireOffreOuverte(id: number): Promise<OffreSalarie | null> {
  const { rows } = await db().query<SansPrime<OffreSalarie>>(
    `select ${COLONNES_SALARIE} from public.recrutement_offres o where o.id = $1 and ${VISIBLE}`,
    [id],
  );
  return (await avecPrime(rows))[0] ?? null;
}

/** Compétences du référentiel (63 à ce jour), tirées de la table centrale des salariés. */
export async function lireReferentielCompetences(): Promise<string[]> {
  const { rows } = await db().query<{ c: string }>(
    "select distinct x as c from public.collaborateurs, unnest(competences_cles) x order by 1",
  );
  return rows.map((r) => r.c);
}

const COLONNES_PRODUCTION = `${COLONNES_SALARIE}, o.statut, o.ouverte_cooptation as "ouverteCooptation", ${VISIBLE} as "visibleSalaries",
  o.cooptation_debut::text as "cooptationDebut", o.id_charge_recrutement as "idCharge", ch.prenom as "prenomCharge", ch.nom as "nomChargeBrut",
  o.id_manager as "idManager", ma.prenom as "prenomManager", ma.nom as "nomManagerBrut",
  o.prime_eligible as "primeEligible", o.prime_montant_prevu::float8 as "primeMontantPrevu",
  (select count(*)::int from public.recrutement_cooptations k where k.id_offre = o.id) as "nbCooptations",
  (select count(*)::int from public.recrutement_cooptations k where k.id_offre = o.id and k.statut = 'RECUE') as "nbATraiter"`;

const JOINTURES = `left join public.collaborateurs ch on ch.id_collaborateur = o.id_charge_recrutement
       left join public.collaborateurs ma on ma.id_collaborateur = o.id_manager`;

type LigneProduction = SansPrime<Omit<OffreProduction, "nomCharge" | "nomManager">> & {
  prenomCharge: string | null;
  nomChargeBrut: string | null;
  prenomManager: string | null;
  nomManagerBrut: string | null;
};
const nom = (prenom: string | null, n: string | null) => (prenom && n ? `${prenom} ${nomPropre(n)}` : null);
const versProduction = ({ prenomCharge, nomChargeBrut, prenomManager, nomManagerBrut, ...o }: LigneProduction) => ({
  ...o,
  nomCharge: nom(prenomCharge, nomChargeBrut),
  nomManager: nom(prenomManager, nomManagerBrut),
});

/** Écran production : toutes les offres du périmètre (portefeuille du chargé si `idPortefeuille`). */
export async function lireOffresProduction(idPortefeuille: number | null): Promise<OffreProduction[]> {
  const { rows } = await db().query<LigneProduction>(
    `select ${COLONNES_PRODUCTION}
       from public.recrutement_offres o
       ${JOINTURES}
      where ($1::int is null or o.id_charge_recrutement = $1)
      order by case o.statut when 'PUBLIEE' then 0 when 'SUSPENDUE' then 1 when 'BROUILLON' then 2 else 3 end, o.reference`,
    [idPortefeuille],
  );
  return avecPrime(rows.map(versProduction));
}

/** Managers présents (profil MANAGER), proposés comme manager du poste d'une offre. */
export async function lireManagers(): Promise<{ id: number; nom: string; codeService: string }[]> {
  const { rows } = await db().query<{ id: number; prenom: string; nom: string; codeService: string }>(
    `select c.id_collaborateur as id, c.prenom, c.nom, c.code_service as "codeService"
       from public.collaborateurs c
      where c.profil_acces = 'MANAGER'
        and (c.date_fin_contrat is null or c.date_fin_contrat >= ${AUJOURDHUI})
      order by c.code_service, c.nom, c.prenom`,
  );
  return rows.map((r) => ({ id: r.id, nom: `${r.prenom} ${nomPropre(r.nom)}`, codeService: r.codeService }));
}

// ------------------------------------------------------------------------------------------------
// Lot 2 : fiche offre complète (L2-O01), demande liée ou exception (L2-O02), diffusion (L2-O03).
// ------------------------------------------------------------------------------------------------

const COLONNES_FICHE = `o.id::int as id, o.reference, o.intitule, o.code_service as "codeService", o.lieu, o.type_contrat as "typeContrat",
  o.missions, o.competences, o.description_entreprise as "descriptionEntreprise", o.description_service as "descriptionService",
  o.profil_recherche as "profilRecherche", o.remuneration, o.date_publication::text as "datePublication", o.date_cloture::text as "dateCloture",
  o.statut, o.id_charge_recrutement as "idCharge", ch.prenom as "prenomCharge", ch.nom as "nomChargeBrut",
  o.id_manager as "idManager", ma.prenom as "prenomManager", ma.nom as "nomManagerBrut", o.poste_manager as "posteManager",
  o.id_demande::int as "idDemande", d.reference as "referenceDemande", o.exception_sans_demande as "exceptionSansDemande",
  o.exception_motif as "exceptionMotif", ex.prenom as "prenomException", ex.nom as "nomException",
  o.diffusion_salaries as "diffusionSalaries", o.diffusion_site_carriere as "diffusionSiteCarriere", o.diffusion_plateformes as "diffusionPlateformes",
  o.ouverte_cooptation as "ouverteCooptation", o.cooptation_debut::text as "cooptationDebut", o.cooptation_fin::text as "cooptationFin",
  (select count(*)::int from public.recrutement_candidatures k where k.id_offre = o.id and k.fusionnee_dans is null) as "nbCandidatures",
  (select count(*)::int from public.recrutement_cooptations k where k.id_offre = o.id) as "nbCooptations"`;

const JOINTURES_FICHE = `${JOINTURES}
       left join public.recrutement_demandes d on d.id = o.id_demande
       left join public.collaborateurs ex on ex.id_collaborateur = o.exception_par`;

type LigneFiche = Omit<OffreFiche, "charge" | "manager" | "exceptionPar"> & {
  prenomCharge: string | null;
  nomChargeBrut: string | null;
  prenomManager: string | null;
  nomManagerBrut: string | null;
  prenomException: string | null;
  nomException: string | null;
};
const versFiche = ({ prenomCharge, nomChargeBrut, prenomManager, nomManagerBrut, prenomException, nomException, ...o }: LigneFiche): OffreFiche => ({
  ...o,
  charge: nom(prenomCharge, nomChargeBrut),
  manager: nom(prenomManager, nomManagerBrut),
  exceptionPar: nom(prenomException, nomException),
});

/** Offres du périmètre (portefeuille : offres du chargé et non affectées), filtrées par statut. */
export async function lireOffresFiches(idPortefeuille: number | null, statut: StatutOffre | null): Promise<OffreFiche[]> {
  const { rows } = await db().query<LigneFiche>(
    `select ${COLONNES_FICHE} from public.recrutement_offres o ${JOINTURES_FICHE}
      where ($1::int is null or o.id_charge_recrutement = $1 or o.id_charge_recrutement is null) and ($2::text is null or o.statut = $2)
      order by case o.statut when 'PUBLIEE' then 0 when 'BROUILLON' then 1 when 'SUSPENDUE' then 2 else 3 end, o.reference desc`,
    [idPortefeuille, statut],
  );
  return rows.map(versFiche);
}

export async function lireOffreFiche(id: number, idPortefeuille: number | null): Promise<OffreFiche | null> {
  const { rows } = await db().query<LigneFiche>(
    `select ${COLONNES_FICHE} from public.recrutement_offres o ${JOINTURES_FICHE}
      where o.id = $1 and ($2::int is null or o.id_charge_recrutement = $2 or o.id_charge_recrutement is null)`,
    [id, idPortefeuille],
  );
  return rows[0] ? versFiche(rows[0]) : null;
}

/** Demandes validées sans offre : point de départ d'une offre préremplie (L2-O02). */
export async function lireDemandesSansOffre(): Promise<{ id: number; reference: string; intitule: string }[]> {
  const { rows } = await db().query<{ id: number; reference: string; intitule: string }>(
    `select d.id::int as id, d.reference, d.intitule from public.recrutement_demandes d
      where d.statut = 'VALIDEE' and not exists (select 1 from public.recrutement_offres o where o.id_demande = d.id and o.statut <> 'CLOTUREE')
      order by d.decidee_le desc nulls last`,
  );
  return rows;
}

/** Offres proposées dans les listes (filtre, saisie d'une candidature). */
export async function lireOffresChoix(idPortefeuille: number | null): Promise<{ id: number; libelle: string; statut: StatutOffre }[]> {
  const { rows } = await db().query<{ id: number; reference: string; intitule: string; statut: StatutOffre }>(
    `select id::int as id, reference, intitule, statut from public.recrutement_offres
      where ($1::int is null or id_charge_recrutement = $1 or id_charge_recrutement is null) order by reference desc`,
    [idPortefeuille],
  );
  return rows.map((r) => ({ id: r.id, libelle: `${r.reference} · ${r.intitule}`, statut: r.statut }));
}
