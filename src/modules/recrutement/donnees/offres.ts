import "server-only";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { lireParametres } from "./parametres";
import { montantPrime, TYPES_CONTRAT, type OffreProduction, type OffreSalarie, type TypeContrat } from "./types";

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

export async function lireOffreProduction(id: number, idPortefeuille: number | null): Promise<OffreProduction | null> {
  const { rows } = await db().query<LigneProduction>(
    `select ${COLONNES_PRODUCTION}
       from public.recrutement_offres o
       ${JOINTURES}
      where o.id = $1 and ($2::int is null or o.id_charge_recrutement = $2)`,
    [id, idPortefeuille],
  );
  return (await avecPrime(rows.map(versProduction)))[0] ?? null;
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
