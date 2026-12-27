import "server-only";
import { cache } from "react";
import type { PoolClient } from "pg";
import { nomPropre } from "@/core/auth/identite";
import { db } from "@/core/db";
import { aujourdhuiParis } from "@/core/outils";
import { salarieConserve } from "@/core/securite";
import { lireFinsContrat, listerSalariesSortants, type SalarieSortant } from "@/workflows/sortie";
import { exigerParcours } from "./embauches";
import type { MotifSortie, StatutSortie } from "./reglesSortie";

/** La migration 0063 est appliquée ; sinon l'onglet Sortie le dit et n'écrit rien. */
export const sortiesMigrees = cache(async (): Promise<boolean> => {
  const { rows } = await db().query<{ ok: boolean }>("select to_regclass('public.parcours_sorties') is not null as ok");
  return Boolean(rows[0]?.ok);
});

export type Sortie = {
  /** Null : départ connu du seul contrat, sans passage par « Effectuer une fin de contrat ». */
  id: number | null;
  salarie: number;
  nom: string;
  /** Motif et date de saisie : null si le départ n'a pas été enregistré ici. */
  motif: MotifSortie | null;
  statut: StatutSortie;
  saisieLe: string | null;
  auteur: string | null;
  /** Date de fin en vigueur dans le contrat ; pour une sortie annulée, celle qui avait été saisie. Null : retirée depuis dans les contrats. */
  fin: string | null;
  /** Date saisie dans Parcours : range la sortie dans un mois quand le contrat n'en a plus, et signale une date modifiée depuis. */
  finSaisie: string;
  /** Terme rétabli par l'annulation. */
  ancienne: string | null;
  annulable: boolean;
};

/** Salariés dont une sortie est encore en cours : le contrat n'a plus de date, ou elle n'est pas dépassée. */
export async function sortiesEnCours(client: Pick<PoolClient, "query"> = db(), salarie: number | null = null): Promise<Set<number>> {
  const { rows } = await client.query<{ salarie: number; periode: number }>(
    `select id_collaborateur as salarie, id_periode::int as periode from public.parcours_sorties
      where statut = 'EN_COURS' and id_periode is not null and ($1::int is null or id_collaborateur = $1)`,
    [salarie],
  );
  const fins = await lireFinsContrat(rows.map((r) => r.periode), client);
  const jour = aujourdhuiParis();
  return new Set(rows.filter((r) => {
    const f = fins.get(r.periode);
    return f && !f.suivi && (f.fin === null || f.fin >= jour);
  }).map((r) => r.salarie));
}

/** Salariés proposés par « Effectuer une fin de contrat ». */
export async function lireSortants(): Promise<SalarieSortant[]> {
  await exigerParcours();
  const [salaries, enCours] = await Promise.all([listerSalariesSortants(), sortiesEnCours()]);
  return salaries.filter((s) => !enCours.has(s.id));
}

/** Toutes les sorties enregistrées, dossiers échus exclus, par date de fin ; annulées en dernier. */
export async function lireSorties(): Promise<Sortie[]> {
  await exigerParcours();
  const { rows } = await db().query<{
    id: number; salarie: number; nom: string; prenom: string; motif: MotifSortie; annulee: boolean; saisieLe: string;
    aPrenom: string | null; aNom: string | null; finSaisie: string; ancienne: string | null; periode: number | null;
  }>(
    `select s.id::int, s.id_collaborateur as salarie, c.nom, c.prenom, s.motif, s.statut = 'ANNULEE' as annulee, s.date_saisie::text as "saisieLe",
            a.prenom as "aPrenom", a.nom as "aNom", s.date_fin_saisie::text as "finSaisie", s.ancienne_date_fin::text as ancienne, s.id_periode::int as periode
       from public.parcours_sorties s
       join public.collaborateurs c using (id_collaborateur)
       left join public.collaborateurs a on a.id_collaborateur = s.saisie_par
      where ${salarieConserve("c")}
      order by s.id`,
  );
  const fins = await lireFinsContrat(rows.flatMap((r) => (r.annulee ? [] : (r.periode ?? []))));
  const jour = aujourdhuiParis();
  return rows
    .map(({ prenom, nom, aPrenom, aNom, annulee, periode, ...r }): Sortie => {
      const f = annulee || periode === null ? undefined : fins.get(periode);
      const fin = annulee ? r.finSaisie : (f?.fin ?? null);
      const statut = annulee ? "ANNULEE" : fin && fin < jour ? "EFFECTIVE" : "EN_COURS";
      return {
        ...r,
        nom: `${prenom} ${nomPropre(nom)}`,
        auteur: aPrenom && aNom ? `${aPrenom} ${nomPropre(aNom)}` : null,
        fin,
        statut,
        annulable: statut === "EN_COURS" && f !== undefined && !f.suivi,
      };
    })
    .sort((a, b) => Number(a.statut === "ANNULEE") - Number(b.statut === "ANNULEE") || (a.fin ?? a.finSaisie).localeCompare(b.fin ?? b.finSaisie) || a.nom.localeCompare(b.nom, "fr"));
}

/** Sorties en cours et annulées ; une sortie effective passe dans « Salarié sortie ». */
export const lireSortiesSuivies = async () => (await lireSorties()).filter((s) => s.statut !== "EFFECTIVE");

/**
 * Salariés déjà sortis, dossiers échus exclus : sorties effectives, et départs dont la date vient du seul contrat (saisie dans l'ADP
 * ou antérieure à cet onglet), sans motif connu.
 */
export async function lireSalariesSortis(): Promise<Sortie[]> {
  const [sorties, { rows }] = await Promise.all([
    lireSorties(),
    db().query<{ salarie: number; nom: string; prenom: string; fin: string }>(
      `select c.id_collaborateur as salarie, c.nom, c.prenom, c.date_fin_contrat::text as fin from public.collaborateurs c
        where c.date_fin_contrat < (now() at time zone 'Europe/Paris')::date and ${salarieConserve("c")}`,
    ),
  ]);
  const effectives = sorties.filter((s) => s.statut === "EFFECTIVE");
  const connus = new Set(effectives.map((s) => `${s.salarie}|${s.fin}`));
  const autres = rows
    .filter((r) => !connus.has(`${r.salarie}|${r.fin}`))
    .map(({ salarie, nom, prenom, fin }): Sortie => ({
      id: null, salarie, nom: `${prenom} ${nomPropre(nom)}`, motif: null, statut: "EFFECTIVE", saisieLe: null, auteur: null, fin, finSaisie: fin, ancienne: null, annulable: false,
    }));
  return [...effectives, ...autres].sort((a, b) => a.fin!.localeCompare(b.fin!) || a.nom.localeCompare(b.nom, "fr"));
}
