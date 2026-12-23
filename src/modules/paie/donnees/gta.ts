import "server-only";
import type { PoolClient } from "pg";
import { joursOuvresDansMois, type Absence } from "./calendrier";
import { bornesMois, type PeriodePaie } from "./types";

/** Motifs GTA d'absence non rémunérée : congé sans solde, garde nationale non payée et congé sabbatique. */
const ABSENCES_NON_REMUNEREES = ["ABSENCE_NON_REMUNEREE", "GARDE_NATIONALE_NON_PAYEE", "CONGE_SABBATIQUE"];
/** Même répartition que l'Espace Expert de la GTA : 25 % pour les 8 premières heures sup de la semaine, 50 % ensuite. */
const HEURES_A_25_PAR_SEMAINE = 8;

/** Lundi de la semaine d'une date « AAAA-MM-JJ ». */
function lundiDe(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export type VariablesGta = { heuresSup: number; tauxHeuresSup: number; absences: number };

/** Jours non travaillés du mois saisis dans le Paramétrage (ponts, fermetures), « AAAA-MM-JJ ». */
export async function lireFermetures(periode: Pick<PeriodePaie, "annee" | "mois">, client: Pick<PoolClient, "query">): Promise<string[]> {
  const { debut, fin } = bornesMois(periode);
  const { rows } = await client.query<{ date: string }>(
    "select date_ferie::text as date from public.gta_jours_feries where date_ferie between $1::date and $2::date",
    [debut, fin],
  );
  return rows.map((r) => r.date);
}

/**
 * Variables du mois tirées des demandes GTA validées, par matricule (lecture seule de `gta_demandes`).
 * Absences : coupées aux bornes du mois. Heures sup : rattachées au mois de leur date de début ; le taux est la moyenne
 * pondérée des heures à 25 % et à 50 %, puisqu'une ligne de paie ne porte qu'un taux.
 */
export async function lireVariablesGta(periode: Pick<PeriodePaie, "annee" | "mois">, client: Pick<PoolClient, "query">): Promise<Map<number, VariablesGta>> {
  const { debut, fin } = bornesMois(periode);
  const joursFermes = await lireFermetures(periode, client);
  const { rows } = await client.query<Absence & { matricule: number; type: string; heures: number | null }>(
    `select id_collaborateur as matricule, type_demande as type, date_debut::text as "dateDebut", demi_journee_debut as "demiJourneeDebut",
            date_fin::text as "dateFin", demi_journee_fin as "demiJourneeFin", nb_heures::float8 as heures
       from public.gta_demandes
      where statut = 'VALIDEE' and date_debut <= $2::date and date_fin >= $1::date and type_demande = any ($3::text[])`,
    [debut, fin, [...ABSENCES_NON_REMUNEREES, "HEURES_SUP"]],
  );

  const absences = new Map<number, number>();
  const semaines = new Map<number, Map<string, number>>();
  for (const d of rows) {
    if (d.type !== "HEURES_SUP") absences.set(d.matricule, (absences.get(d.matricule) ?? 0) + joursOuvresDansMois(d, debut, fin, joursFermes));
    else if (d.dateDebut >= debut) {
      const s = semaines.get(d.matricule) ?? new Map<string, number>();
      const lundi = lundiDe(d.dateDebut);
      semaines.set(d.matricule, s.set(lundi, (s.get(lundi) ?? 0) + (d.heures ?? 0)));
    }
  }

  const resultat = new Map<number, VariablesGta>();
  for (const matricule of new Set([...absences.keys(), ...semaines.keys()])) {
    const parSemaine = [...(semaines.get(matricule)?.values() ?? [])];
    const total = parSemaine.reduce((t, h) => t + h, 0);
    const a25 = parSemaine.reduce((t, h) => t + Math.min(h, HEURES_A_25_PAR_SEMAINE), 0);
    resultat.set(matricule, {
      heuresSup: Math.round(total * 100) / 100,
      tauxHeuresSup: total > 0 ? Math.round(((a25 * 25 + (total - a25) * 50) / total) * 100) / 100 : 25,
      absences: absences.get(matricule) ?? 0,
    });
  }
  return resultat;
}
