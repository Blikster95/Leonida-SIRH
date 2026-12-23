import "server-only";
import type { PoolClient } from "pg";
import { presenceDansMois, type Intervalle } from "./calendrier";
import { lireFermetures } from "./gta";
import { lireSalaries, lireVariables } from "./lecture";
import { calculerBulletin, type BulletinCalcule, type ParametresCalcul, type ProtectionSociale } from "./moteur";
import { bornesMois, VARIABLES_VIDES, type PeriodePaie, type SalariePaie } from "./types";

type Requeteur = Pick<PoolClient, "query">;

/** Tous les réglages de la paie, à figer tels quels. `verrou` : ils ne changent plus jusqu'à la fin de la transaction. */
export async function lireParametresCalcul(q: Requeteur, verrou = false): Promise<ParametresCalcul> {
  // `to_jsonb` rend les `numeric` en nombres.
  const { rows } = await q.query<{ parametres: ParametresCalcul }>(
    `select to_jsonb(p) - 'id' as parametres from public.paie_parametres p where id = 1${verrou ? " for share" : ""}`,
  );
  if (!rows[0]) throw new Error("Réglages de la paie introuvables (paie_parametres)");
  return rows[0].parametres;
}

/** Périodes d'emploi qui touchent le mois, par matricule : contrats ADP, sinon dates de la fiche centrale. */
async function lireEmplois(matricules: number[], debut: string, fin: string, q: Requeteur): Promise<Map<number, Intervalle[]>> {
  // Bornée par l'embauche et la sortie de la fiche centrale : une sortie peut y être saisie sur un CDI sans terme.
  const { rows } = await q.query<Intervalle & { matricule: number }>(
    `select c.id_collaborateur as matricule, greatest(c.date_embauche, p.date_debut)::text as debut, least(c.date_fin_contrat, p.date_fin)::text as fin
       from public.collaborateurs c
       left join public.adp_periodes_contrat p
              on p.id_collaborateur = c.id_collaborateur and p.date_debut <= $3::date and (p.date_fin is null or p.date_fin >= $2::date)
      where c.id_collaborateur = any ($1::int[])`,
    [matricules, debut, fin],
  );
  const emplois = new Map<number, Intervalle[]>();
  for (const { matricule, ...i } of rows) emplois.set(matricule, [...(emplois.get(matricule) ?? []), i]);
  return emplois;
}

/**
 * Couverture la plus récente du mois. Aucune adhésion enregistrée : régime standard par défaut, sauf stagiaire (rien).
 * Adhésions enregistrées mais aucune sur le mois, ou « non adhérent » : rien.
 */
async function lireProtections(salaries: SalariePaie[], debut: string, fin: string, q: Requeteur): Promise<Map<number, ProtectionSociale>> {
  const { rows } = await q.query<{
    matricule: number;
    mutuelle: string | null;
    option: "OPTION_1" | "OPTION_2" | null;
    famille: boolean;
    formule: string | null;
  }>(
    `select s.matricule, x.mutuelle, x.option_mutuelle as option, coalesce(r.avec_famille, false) as famille, x.formule_prevoyance as formule
       from unnest($1::int[]) as s (matricule)
       left join lateral (
         select a.mutuelle, a.option_mutuelle, a.contrat_mutuelle, a.formule_prevoyance from public.adp_protection_periodes a
          where a.id_collaborateur = s.matricule and a.date_debut <= $3::date and (a.date_fin is null or a.date_fin >= $2::date)
          order by a.date_debut desc limit 1
       ) x on true
       left join public.param_adp_regimes_mutuelle r on r.code = x.contrat_mutuelle
      where exists (select 1 from public.adp_protection_periodes a where a.id_collaborateur = s.matricule)`,
    [salaries.map((s) => s.matricule), debut, fin],
  );
  const lues = new Map(rows.map((r) => [r.matricule, r]));
  return new Map(
    salaries.map((s): [number, ProtectionSociale] => {
      const l = lues.get(s.matricule);
      if (!l) return [s.matricule, s.contrat === "Stage" ? { mutuelle: null, prevoyance: null } : { mutuelle: { option: null, famille: false }, prevoyance: "STANDARD" }];
      return [
        s.matricule,
        {
          mutuelle: l.mutuelle === "ADHERENT" ? { option: l.option, famille: l.famille } : null,
          prevoyance: l.formule === null ? null : l.formule === "AVANCE" ? "AVANCE" : "STANDARD",
        },
      ];
    }),
  );
}

export type BulletinSalarie = BulletinCalcule & { salarie: SalariePaie };

/** Calcule les bulletins de tous les salariés à payer sur le mois. Lecture seule : prévisualisation et validation partagent ce calcul. */
export async function calculerPeriode(
  periode: PeriodePaie,
  parametres: ParametresCalcul,
  q: Requeteur,
): Promise<{ bulletins: BulletinSalarie[]; sansSalaire: SalariePaie[] }> {
  const { debut, fin } = bornesMois(periode);
  const tous = await lireSalaries(periode, q);
  const sansSalaire = tous.filter((s) => !(s.salaire > 0));
  const salaries = tous.filter((s) => s.salaire > 0);
  const matricules = salaries.map((s) => s.matricule);
  const variables = await lireVariables(periode.id, q);
  const fermetures = await lireFermetures(periode, q);
  const emplois = await lireEmplois(matricules, debut, fin, q);
  const protections = await lireProtections(salaries, debut, fin, q);
  const bulletins = salaries.map((salarie) => ({
    salarie,
    ...calculerBulletin(parametres, {
      annee: periode.annee,
      finMois: fin,
      contrat: {
        type: salarie.contrat,
        cycle: salarie.cycle,
        etp: salarie.etp,
        heuresHebdo: salarie.heuresHebdo,
        salaireMensuel: salarie.salaire,
        ancienneteDepuis: salarie.ancienneteDepuis,
        blocageHeuresSup: salarie.blocageHeuresSup,
      },
      presence: presenceDansMois(emplois.get(salarie.matricule) ?? [], debut, fin, fermetures),
      protection: protections.get(salarie.matricule)!,
      variables: variables.get(salarie.matricule) ?? VARIABLES_VIDES,
    }),
  }));
  return { bulletins, sansSalaire };
}
