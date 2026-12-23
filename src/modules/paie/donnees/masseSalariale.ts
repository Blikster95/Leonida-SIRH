import "server-only";
import { db } from "@/core/db";
import { exigerRhAdmin } from "./droits";
import { cleMois, libelleMois, type PeriodePaie } from "./types";

/*
 * Masse salariale : agrégats des bulletins enregistrés, périodes VALIDEE seulement (condition tenue dans chaque requête).
 * Les sommes sont faites en `numeric` par la base : aucun écart de centime. Pas de filtre par genre : `collaborateurs`
 * n'a pas cette colonne.
 */

type Mois = Pick<PeriodePaie, "annee" | "mois">;
/** `mois` null : cumul de l'année. `service` et `contrat` null : tous. */
export type FiltresMasse = { annee: number; mois: number | null; service: string | null; contrat: string | null };
export type ChoixMasse = { periodes: Mois[]; services: string[]; contrats: string[] };
export type ParametresMasse = { periode?: string | null; service?: string | null; contrat?: string | null };

export type Agregat = {
  /** Salariés distincts ; `bulletins` compte un salarié une fois par mois payé. */
  effectif: number;
  bulletins: number;
  brut: number;
  cotisationsSalariales: number;
  cotisationsPatronales: number;
  net: number;
  coutEmployeur: number;
  /** Brut moyen par bulletin, donc par salarié et par mois, y compris sur un cumul annuel. */
  brutMoyen: number;
};
export type AgregatService = Agregat & { service: string; part: number };
export type AgregatContrat = Agregat & { contrat: string };
export type MasseSalariale = {
  total: Agregat;
  services: AgregatService[];
  contrats: AgregatContrat[];
  /** Une ligne par période validée de l'année, à 0 si les filtres n'y retiennent aucun bulletin. */
  evolution: (Agregat & Mois)[];
  /** Brut moyen comparé à la période (ou à l'année) validée précédente, à filtres égaux ; null si elle n'existe pas. */
  ecart: { libelle: string; montant: number; pct: number | null } | null;
};

/**
 * Un bulletin par ligne. Contrat : celui figé dans le bulletin. Service : celui de la période de contrat du mois,
 * comme sur la fiche du bulletin, sinon celui de la fiche centrale.
 */
const BULLETINS = `
  select b.id, b.id_collaborateur, p.annee, p.mois, coalesce(k.code_service, c.code_service) as service,
         coalesce(b.detail_json #>> '{contrat,type}', c.type_contrat) as contrat,
         b.brut_total, b.cotisations_salariales, b.cotisations_patronales, b.net_a_payer, b.cout_employeur
    from public.paie_bulletins b
    join public.paie_periodes p on p.id = b.id_periode and p.statut = 'VALIDEE'
    join public.collaborateurs c on c.id_collaborateur = b.id_collaborateur
    left join lateral (
      select x.code_service from public.adp_periodes_contrat x
       where x.id_collaborateur = c.id_collaborateur and x.date_debut < make_date(p.annee, p.mois, 1) + interval '1 month'
         and (x.date_fin is null or x.date_fin >= make_date(p.annee, p.mois, 1))
       order by x.date_debut desc, x.id desc limit 1
    ) k on true`;

const SOMMES = `
  count(distinct s.id_collaborateur)::int as effectif, count(s.id)::int as bulletins,
  coalesce(sum(s.brut_total), 0)::float8 as brut,
  coalesce(sum(s.cotisations_salariales), 0)::float8 as "cotisationsSalariales",
  coalesce(sum(s.cotisations_patronales), 0)::float8 as "cotisationsPatronales",
  coalesce(sum(s.net_a_payer), 0)::float8 as net,
  coalesce(sum(s.cout_employeur), 0)::float8 as "coutEmployeur",
  coalesce(round(avg(s.brut_total), 2), 0)::float8 as "brutMoyen"`;

/** Périodes validées (de la plus récente à la plus ancienne), services et contrats présents dans leurs bulletins. */
export async function lireChoixMasse(): Promise<ChoixMasse> {
  await exigerRhAdmin();
  const [periodes, valeurs] = await Promise.all([
    db().query<Mois>("select annee, mois from public.paie_periodes where statut = 'VALIDEE' order by annee desc, mois desc"),
    db().query<{ service: string; contrat: string }>(`select distinct s.service, s.contrat from (${BULLETINS}) s`),
  ]);
  const uniques = (v: string[]) => [...new Set(v)].sort((a, b) => a.localeCompare(b, "fr"));
  return { periodes: periodes.rows, services: uniques(valeurs.rows.map((v) => v.service)), contrats: uniques(valeurs.rows.map((v) => v.contrat)) };
}

/**
 * Filtres de l'adresse, limités aux choix existants. `periode` : « 2026-12 » (un mois) ou « 2026 » (cumul de l'année) ; à
 * défaut, la dernière période validée. Une valeur inconnue est ignorée et signalée par `invalide`. Null : rien de validé.
 */
export function resoudreFiltres(p: ParametresMasse, choix: ChoixMasse): { filtres: FiltresMasse; invalide: boolean } | null {
  const derniere = choix.periodes[0];
  if (!derniere) return null;
  const mois = choix.periodes.find((x) => cleMois(x) === p.periode);
  const annee = choix.periodes.find((x) => String(x.annee) === p.periode)?.annee;
  const service = choix.services.find((s) => s === p.service) ?? null;
  const contrat = choix.contrats.find((c) => c === p.contrat) ?? null;
  return {
    filtres: { ...(annee ? { annee, mois: null } : { annee: (mois ?? derniere).annee, mois: (mois ?? derniere).mois }), service, contrat },
    invalide: Boolean((p.periode && !mois && !annee) || (p.service && !service) || (p.contrat && !contrat)),
  };
}

export const clePeriode = (f: Pick<FiltresMasse, "annee" | "mois">) => (f.mois ? cleMois({ annee: f.annee, mois: f.mois }) : String(f.annee));
export const libellePeriode = (f: Pick<FiltresMasse, "annee" | "mois">) => (f.mois ? libelleMois({ annee: f.annee, mois: f.mois }) : `année ${f.annee}`);
/** Filtres actifs, pour une adresse. */
export const parametresAdresse = (f: FiltresMasse) =>
  new URLSearchParams({ periode: clePeriode(f), ...(f.service && { service: f.service }), ...(f.contrat && { contrat: f.contrat }) });

/** Période (ou année) validée juste avant celle des filtres. */
function precedente(f: FiltresMasse, periodes: Mois[]): Pick<FiltresMasse, "annee" | "mois"> | null {
  if (f.mois === null) {
    const annee = periodes.find((p) => p.annee < f.annee)?.annee;
    return annee ? { annee, mois: null } : null;
  }
  const { annee, mois } = f;
  return periodes.find((p) => p.annee < annee || (p.annee === annee && p.mois < mois)) ?? null;
}

const SELECTION = `s.annee = $1::int and ($2::int is null or s.mois = $2::int)
        and ($3::text is null or s.service = $3::text) and ($4::text is null or s.contrat = $4::text)`;
const valeurs = (f: FiltresMasse) => [f.annee, f.mois, f.service, f.contrat];

/** Tous les agrégats de l'écran et de l'export, pour des filtres issus de `resoudreFiltres`. Réservé aux RH / Admin. */
export async function lireMasseSalariale(f: FiltresMasse, periodes: Mois[]): Promise<MasseSalariale> {
  await exigerRhAdmin();
  const avant = precedente(f, periodes);
  const [groupes, evolution, reference] = await Promise.all([
    db().query<Agregat & { niveau: "TOTAL" | "SERVICE" | "CONTRAT"; service: string | null; contrat: string | null }>(
      `select case when grouping(s.service) = 0 then 'SERVICE' when grouping(s.contrat) = 0 then 'CONTRAT' else 'TOTAL' end as niveau,
              s.service, s.contrat, ${SOMMES}
         from (${BULLETINS}) s
        where ${SELECTION}
        group by grouping sets ((), (s.service), (s.contrat))
        order by sum(s.cout_employeur) desc nulls last, s.service, s.contrat`,
      valeurs(f),
    ),
    db().query<Agregat & Mois>(
      `select e.annee, e.mois, ${SOMMES}
         from public.paie_periodes e
         left join (${BULLETINS}) s
                on s.annee = e.annee and s.mois = e.mois and ($2::text is null or s.service = $2::text) and ($3::text is null or s.contrat = $3::text)
        where e.statut = 'VALIDEE' and e.annee = $1::int
        group by e.annee, e.mois
        order by e.mois`,
      [f.annee, f.service, f.contrat],
    ),
    avant ? db().query<Agregat>(`select ${SOMMES} from (${BULLETINS}) s where ${SELECTION}`, valeurs({ ...f, ...avant })) : null,
  ]);

  // Le regroupement vide « () » rend toujours une ligne, même sans aucun bulletin.
  const total = groupes.rows.find((g) => g.niveau === "TOTAL")!;
  const moyenAvant = reference?.rows[0];
  const ecart = moyenAvant ? Math.round((total.brutMoyen - moyenAvant.brutMoyen) * 100) / 100 : 0;
  return {
    total,
    services: groupes.rows
      .filter((g) => g.niveau === "SERVICE")
      .map((g) => ({ ...g, service: g.service!, part: total.coutEmployeur > 0 ? (g.coutEmployeur / total.coutEmployeur) * 100 : 0 })),
    contrats: groupes.rows.filter((g) => g.niveau === "CONTRAT").map((g) => ({ ...g, contrat: g.contrat! })),
    evolution: evolution.rows,
    ecart:
      avant && moyenAvant && moyenAvant.bulletins > 0 && total.bulletins > 0
        ? { libelle: avant.mois ? libellePeriode(avant) : `l'année ${avant.annee}`, montant: ecart, pct: moyenAvant.brutMoyen > 0 ? (ecart / moyenAvant.brutMoyen) * 100 : null }
        : null,
  };
}
