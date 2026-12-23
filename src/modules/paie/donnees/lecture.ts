import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { exigerRhAdmin } from "./droits";
import {
  anneesRevolues,
  bornesMois,
  palierAtteint,
  VARIABLES_VIDES,
  type LigneVariables,
  type PalierAnciennete,
  type PeriodePaie,
  type SalariePaie,
  type Variables,
} from "./types";

type Requeteur = Pick<PoolClient, "query">;

/** Identité de l'entreprise, saisie dans Paramétrage > Entreprise. */
export async function lireEntreprise() {
  const { rows } = await db().query<{ raisonSociale: string; siret: string; codeNaf: string; convention: string }>(
    `select raison_sociale as "raisonSociale", siret, code_naf as "codeNaf", convention_collective as convention
       from public.parametrage_entreprise where id = 1`,
  );
  return rows[0] ?? null;
}

/** Les tables de la paie existent (migration 0054 appliquée). */
export async function paieMigree(): Promise<boolean> {
  const { rows } = await db().query<{ ok: boolean }>("select to_regclass('public.paie_periodes') is not null as ok");
  return Boolean(rows[0]?.ok);
}

/** Périodes ouvertes ou validées, de la plus récente à la plus ancienne. */
export async function lirePeriodes(): Promise<PeriodePaie[]> {
  await exigerRhAdmin();
  const { rows } = await db().query<PeriodePaie>("select id, annee, mois, statut from public.paie_periodes order by annee desc, mois desc");
  return rows;
}

/**
 * Salariés à payer sur le mois. Exclus : freelances, contrats terminés avant le mois et embauches postérieures.
 * Contrat, cycle et salaire sont ceux de la dernière période de contrat ADP du mois (avenant compris), sinon ceux de la
 * fiche centrale. Un salarié dont aucune période de contrat ne touche le mois n'y est pas employé.
 */
export async function lireSalaries(periode: Pick<PeriodePaie, "annee" | "mois">, q: Requeteur = db()): Promise<SalariePaie[]> {
  const { debut, fin } = bornesMois(periode);
  const { rows } = await q.query<Omit<SalariePaie, "blocageHeuresSup"> & { forfait: boolean }>(
    `select c.id_collaborateur as matricule, c.prenom, c.nom, c.code_service as "codeService",
            coalesce(p.type_contrat, c.type_contrat) as contrat, coalesce(g.libelle, p.cycle_travail, c.cycle_travail) as cycle,
            coalesce(g.est_forfait_jours, false) as forfait, coalesce(c.date_anciennete, c.date_embauche)::text as "ancienneteDepuis",
            coalesce(p.salaire_brut, c.salaire_brut_mensuel)::float8 as salaire
       from public.collaborateurs c
       left join lateral (
         select x.id, x.type_contrat, x.cycle_travail, x.salaire_brut from public.adp_periodes_contrat x
          where x.id_collaborateur = c.id_collaborateur and x.date_debut <= $2::date and (x.date_fin is null or x.date_fin >= $1::date)
          order by x.date_debut desc, x.id desc limit 1
       ) p on true
       left join public.gta_cycles_travail g on g.code = coalesce(p.cycle_travail, c.cycle_travail)
      where c.date_embauche <= $2::date and (c.date_fin_contrat is null or c.date_fin_contrat >= $1::date)
        and coalesce(p.type_contrat, c.type_contrat) <> 'Freelance'
        and (p.id is not null or not exists (select 1 from public.adp_periodes_contrat x where x.id_collaborateur = c.id_collaborateur))
      order by c.nom, c.prenom, c.id_collaborateur`,
    [debut, fin],
  );
  return rows.map(({ forfait, ...s }) => ({ ...s, blocageHeuresSup: forfait ? "Forfait jours" : s.contrat === "Stage" ? "Stage" : null }));
}

/** Variables enregistrées d'une période, par matricule. */
export async function lireVariables(idPeriode: number, q: Requeteur = db()): Promise<Map<number, Variables>> {
  const { rows } = await q.query<Variables & { matricule: number }>(
    `select id_collaborateur as matricule, heures_sup_nb::float8 as "heuresSup", heures_sup_taux::float8 as "tauxHeuresSup",
            prime_ponctuelle_montant::float8 as prime, coalesce(prime_ponctuelle_libelle, '') as "libellePrime",
            jours_absence_non_remuneree::float8 as absences, source_gta as "sourceGta"
       from public.paie_variables where id_periode = $1`,
    [idPeriode],
  );
  return new Map(rows.map(({ matricule, ...v }) => [matricule, v]));
}

/** Tableau de saisie : une ligne par salarié, ancienneté arrêtée au dernier jour du mois. Réservé aux RH / Admin. */
export async function lireTableau(periode: PeriodePaie): Promise<LigneVariables[]> {
  await exigerRhAdmin();
  const [salaries, variables, parametres] = await Promise.all([
    lireSalaries(periode),
    lireVariables(periode.id),
    db().query<{ paliers: PalierAnciennete[] }>("select paliers_anciennete_json as paliers from public.paie_parametres where id = 1"),
  ]);
  const paliers = parametres.rows[0]?.paliers ?? [];
  const { fin } = bornesMois(periode);
  return salaries.map((s) => {
    const annees = anneesRevolues(s.ancienneteDepuis, fin);
    return { ...s, annees, tauxAnciennete: palierAtteint(paliers, annees)?.taux ?? 0, variables: variables.get(s.matricule) ?? VARIABLES_VIDES };
  });
}
