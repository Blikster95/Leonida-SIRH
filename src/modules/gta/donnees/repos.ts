import "server-only";
import type { PoolClient } from "pg";
import { db, enTransaction } from "@/core/db";
import { aujourdhuiParis } from "@/core/outils";
import { estWeekEnd, joursFeries } from "./calendrier";
import { FORFAIT_ANNUEL_DEFAUT } from "./horaires";
import {
  calculerDroits,
  detailJdr,
  trancheCourante,
  typeRepos,
  type CompteurRepos,
  type DetailJdr,
  type FeriesOuvres,
  type ParamCycle,
  type PeriodeCycle,
  type Tranche,
} from "./reglesRepos";

/*
 * Compteurs RTT / JDR (table `public.gta_compteurs_repos`, migration 0017), synchronisés avec les périodes de contrat
 * ADP (`public.adp_periodes_contrat`, lues directement en base : la GTA n'importe rien du module ADP). Sans période
 * ADP (ex. Freelance), le cycle de la table centrale s'applique depuis la date d'embauche.
 *
 * `collaborateurs.solde_rtt` reste le total disponible : il est recalculé ici (somme des tranches non périmées),
 * débité à la validation d'une demande RTT et fixé par une régularisation, en même temps que les tranches.
 */

type Requeteur = Pick<PoolClient, "query">;

const centiemes = (n: number) => Math.round(n * 100) / 100;

/** Verrou global des compteurs RTT / JDR, pris jusqu'à la fin de la transaction. */
const verrouiller = (c: Requeteur) => c.query("select pg_advisory_xact_lock(hashtext('gta_repos'), 0)");

/** Paramètres des cycles de travail (`public.gta_cycles_travail`). */
export async function lireCycles(q: Requeteur = db()): Promise<Map<string, ParamCycle & { libelle: string }>> {
  const { rows } = await q.query<{ code: string; libelle: string; rtt: number; forfait: boolean; jours: number | null }>(
    `select code, libelle, rtt_annuels::float8 as rtt, est_forfait_jours as forfait, jours_forfait_annuel as jours
       from public.gta_cycles_travail`,
  );
  return new Map(
    rows.map((r) => [r.code, { libelle: r.libelle, rttAnnuels: r.rtt, forfait: r.forfait, joursForfait: r.jours ?? FORFAIT_ANNUEL_DEFAUT }]),
  );
}

/**
 * Jours fériés tombant du lundi au vendredi, par année, lus dans `public.gta_jours_feries`. Les ponts et fermetures
 * de l'employeur (`est_fictif_ou_pont`) ne sont pas des jours fériés : ils ne réduisent pas les JDR.
 * Année absente de la table : fériés légaux calculés par le calendrier.
 */
export async function lireFeriesOuvres(q: Requeteur = db()): Promise<FeriesOuvres> {
  const { rows } = await q.query<{ annee: number; nombre: number }>(
    `select extract(year from date_ferie)::int as annee, count(*) filter (where extract(isodow from date_ferie) < 6)::int as nombre
       from public.gta_jours_feries
      where not est_fictif_ou_pont
      group by 1`,
  );
  const parAnnee = new Map(rows.map((r) => [r.annee, r.nombre]));
  return (annee) => parAnnee.get(annee) ?? [...joursFeries(annee).keys()].filter((n) => !estWeekEnd(n)).length;
}

/** Périmètre d'une synchronisation : salariés listés, subordonnés d'un manager, ou toute l'entreprise (vide). */
export type Perimetre = { ids?: number[]; idManager?: number | null };

/**
 * Recalcule les tranches des salariés du périmètre, à la date du jour (Paris), dans la transaction `c` :
 * acquisitions RTT des mois révolus, attribution des JDR, arrondi des années closes, péremption au 31/12,
 * puis `collaborateurs.solde_rtt`. Idempotent : sans changement de période ou de date, rien n'est réécrit.
 */
export async function synchroniserRepos(c: PoolClient, perimetre: Perimetre = {}): Promise<void> {
  await verrouiller(c);
  const aujourdhui = aujourdhuiParis();
  const ids = perimetre.ids ?? null;
  const idManager = perimetre.idManager ?? null;

  // Requêtes séquentielles : un client de transaction n'exécute qu'une requête à la fois (pg).
  const { rows: salaries } = await c.query<{ id: number; cycle: string; embauche: string; fin: string | null }>(
    `select id_collaborateur as id, cycle_travail as cycle, date_embauche::text as embauche, date_fin_contrat::text as fin
       from public.collaborateurs
      where ($1::int[] is null or id_collaborateur = any ($1)) and ($2::int is null or id_manager = $2)`,
    [ids, idManager],
  );
  const { rows: periodes } = await c.query<{ id: number; debut: string; fin: string | null; cycle: string }>(
    `select p.id_collaborateur as id, p.date_debut::text as debut, p.date_fin::text as fin, p.cycle_travail as cycle
       from public.adp_periodes_contrat p
       join public.collaborateurs c on c.id_collaborateur = p.id_collaborateur
      where ($1::int[] is null or c.id_collaborateur = any ($1)) and ($2::int is null or c.id_manager = $2)
      order by p.date_debut, p.id`,
    [ids, idManager],
  );
  const { rows: existantes } = await c.query<{ id: number; compteur: CompteurRepos; debut: string; fin: string; expire: string }>(
    `select r.id_collaborateur as id, r.compteur, r.periode_debut::text as debut,
            r.periode_fin::text as fin, r.expire_le::text as expire
       from public.gta_compteurs_repos r
       join public.collaborateurs c on c.id_collaborateur = r.id_collaborateur
      where r.perdu is null and not r.reprise
        and ($1::int[] is null or c.id_collaborateur = any ($1)) and ($2::int is null or c.id_manager = $2)`,
    [ids, idManager],
  );
  const { rows: demarrage } = await c.query<{ rtt: string; jdr: string }>("select rtt_depuis::text as rtt, jdr_depuis::text as jdr from public.gta_repos_demarrage");
  const cycles = await lireCycles(c);
  const feriesOuvres = await lireFeriesOuvres(c);
  if (salaries.length === 0 || !demarrage[0]) return;

  const parSalarie = new Map<number, PeriodeCycle[]>();
  for (const p of periodes) {
    const liste = parSalarie.get(p.id) ?? [];
    liste.push({ debut: p.debut, fin: p.fin, cycle: p.cycle });
    parSalarie.set(p.id, liste);
  }

  const lignes: (Tranche & { id: number })[] = [];
  const cles = new Set<string>();
  for (const s of salaries) {
    const historique = parSalarie.get(s.id) ?? [{ debut: s.embauche, fin: s.fin, cycle: s.cycle }];
    for (const t of calculerDroits(historique, cycles, aujourdhui, demarrage[0], feriesOuvres)) {
      lignes.push({ id: s.id, ...t });
      cles.add(`${s.id}|${t.compteur}|${t.periodeDebut}`);
    }
  }
  // Tranche existante qui n'a plus de droits (ex. avenant rétroactif) : ramenée à 0, ajustements et prises conservés.
  for (const e of existantes) {
    if (cles.has(`${e.id}|${e.compteur}|${e.debut}`)) continue;
    // Bornes de la ligne elle-même : une tranche d'un ancien découpage (RTT au 1er juin) ne doit pas viser une autre clé.
    if (e.expire < aujourdhui) continue; // Tranche à périmer ci-dessous, acquis inchangé.
    lignes.push({ id: e.id, compteur: e.compteur, periodeDebut: e.debut, periodeFin: e.fin, expireLe: e.expire, acquis: 0 });
  }

  if (lignes.length > 0)
    await c.query(
      `insert into public.gta_compteurs_repos (id_collaborateur, compteur, periode_debut, periode_fin, expire_le, acquis)
       select x.id, x.compteur, x."periodeDebut", x."periodeFin", x."expireLe", x.acquis
         from json_to_recordset($1::json)
           as x(id int, compteur text, "periodeDebut" date, "periodeFin" date, "expireLe" date, acquis numeric)
       on conflict (id_collaborateur, compteur, periode_debut) do update
          set acquis = excluded.acquis, maj_le = now()
        where not public.gta_compteurs_repos.reprise and public.gta_compteurs_repos.perdu is null
          and public.gta_compteurs_repos.acquis is distinct from excluded.acquis`,
      [JSON.stringify(lignes)],
    );

  const idsSalaries = salaries.map((s) => s.id);
  // Péremption : au lendemain de la date de validité, le reliquat est perdu (remis à 0).
  await c.query(
    `update public.gta_compteurs_repos
        set perdu = greatest(0, acquis + ajustement - consomme), maj_le = now()
      where perdu is null and expire_le < $2::date and id_collaborateur = any ($1::int[])`,
    [idsSalaries, aujourdhui],
  );
  // Total disponible dans la table centrale (0 sans tranche : temps plein 35h).
  await c.query(
    `update public.collaborateurs c
        set solde_rtt = s.total, updated_at = now()
       from (select c2.id_collaborateur as id,
                    greatest(0, coalesce(sum(r.acquis + r.ajustement - r.consomme) filter (where r.perdu is null), 0)) as total
               from public.collaborateurs c2
               left join public.gta_compteurs_repos r on r.id_collaborateur = c2.id_collaborateur
              where c2.id_collaborateur = any ($1::int[])
              group by c2.id_collaborateur) s
      where c.id_collaborateur = s.id and c.solde_rtt is distinct from s.total`,
    [idsSalaries],
  );
}

/** Synchronisation dans sa propre transaction (affichage des pages). */
export async function synchroniserReposSeul(perimetre: Perimetre = {}): Promise<void> {
  await enTransaction((client) => synchroniserRepos(client, perimetre));
}

type LigneTranche = { compteur: CompteurRepos; debut: string; fin: string; expire: string; solde: number };

async function tranchesActives(c: Requeteur, id: number, verrou = false): Promise<LigneTranche[]> {
  const { rows } = await c.query<LigneTranche>(
    `select compteur, periode_debut::text as debut, periode_fin::text as fin, expire_le::text as expire,
            (acquis + ajustement - consomme)::float8 as solde
       from public.gta_compteurs_repos
      where id_collaborateur = $1 and perdu is null
      order by expire_le, periode_debut, compteur
      ${verrou ? "for update" : ""}`,
    [id],
  );
  return rows;
}

/** Débite `jours` des tranches, la plus proche de sa péremption d'abord (après le débit de `solde_rtt`). */
export async function debiterRepos(c: PoolClient, id: number, jours: number): Promise<void> {
  const tranches = await tranchesActives(c, id, true);
  let reste = centiemes(jours);
  for (const [i, t] of tranches.entries()) {
    if (reste <= 0) break;
    // La dernière tranche absorbe un éventuel écart d'arrondi.
    const pris = i === tranches.length - 1 ? reste : Math.min(reste, Math.max(0, t.solde));
    if (pris <= 0) continue;
    await c.query(
      `update public.gta_compteurs_repos set consomme = consomme + $4, maj_le = now()
        where id_collaborateur = $1 and compteur = $2 and periode_debut = $3::date`,
      [id, t.compteur, t.debut, pris],
    );
    reste = centiemes(reste - pris);
  }
}

/**
 * Rend `jours` aux tranches débitées par une demande validée le `valideeLe` (« AAAA-MM-JJ »), dans l'ordre inverse du
 * débit, parmi les tranches utilisables ce jour-là. À encadrer par `synchroniserRepos`, qui recalcule `solde_rtt`.
 * Une tranche périmée depuis reprend ses jours, mais ils restent perdus (RTT et JDR ne se reportent pas).
 * Ce que les tranches n'ont pas enregistré (demande antérieure à leur mise en service) est crédité par ajustement.
 * Retourne le nombre de jours rendus à une tranche périmée, ou null si rien ne peut être crédité.
 */
export async function recrediterRepos(
  c: PoolClient,
  id: number,
  jours: number,
  valideeLe: string,
  cycle: CompteurRepos | null,
): Promise<number | null> {
  const { rows } = await c.query<{ compteur: CompteurRepos; debut: string; consomme: number; perimee: boolean }>(
    `select compteur, periode_debut::text as debut, consomme::float8 as consomme, perdu is not null as perimee
       from public.gta_compteurs_repos
      where id_collaborateur = $1 and consomme > 0 and periode_debut <= $2::date and expire_le >= $2::date
      order by expire_le desc, periode_debut desc, compteur desc
      for update`,
    [id, valideeLe],
  );
  let reste = centiemes(jours);
  let perimes = 0;
  for (const t of rows) {
    if (reste <= 0) break;
    const rendu = Math.min(reste, t.consomme);
    await c.query(
      `update public.gta_compteurs_repos
          set consomme = consomme - $4::numeric, perdu = case when perdu is not null then perdu + $4::numeric end, maj_le = now()
        where id_collaborateur = $1 and compteur = $2 and periode_debut = $3::date`,
      [id, t.compteur, t.debut, rendu],
    );
    reste = centiemes(reste - rendu);
    if (t.perimee) perimes = centiemes(perimes + rendu);
  }
  if (reste > 0 && !(await ajusterRepos(c, id, reste, cycle))) return null;
  return perimes;
}

/**
 * Applique une régularisation de `ecart` jours aux tranches : un crédit va à la tranche la plus récente
 * (créée pour la période en cours si besoin), un débit est pris d'abord sur la tranche qui expire la première.
 * Retourne false si le salarié n'a ni tranche ni cycle à RTT / JDR (temps plein 35h).
 */
export async function ajusterRepos(c: PoolClient, id: number, ecart: number, cycle: CompteurRepos | null): Promise<boolean> {
  const tranches = await tranchesActives(c, id, true);
  const modifier = (t: Pick<LigneTranche, "compteur" | "debut">, delta: number) =>
    c.query(
      `update public.gta_compteurs_repos set ajustement = ajustement + $4, maj_le = now()
        where id_collaborateur = $1 and compteur = $2 and periode_debut = $3::date`,
      [id, t.compteur, t.debut, delta],
    );

  if (ecart > 0) {
    const recente = tranches.at(-1);
    if (recente) {
      await modifier(recente, ecart);
      return true;
    }
    if (!cycle) return false;
    const b = trancheCourante(cycle, aujourdhuiParis());
    await c.query(
      `insert into public.gta_compteurs_repos (id_collaborateur, compteur, periode_debut, periode_fin, expire_le, ajustement)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (id_collaborateur, compteur, periode_debut) do update set ajustement = public.gta_compteurs_repos.ajustement + excluded.ajustement`,
      [id, cycle, b.periodeDebut, b.periodeFin, b.expireLe, ecart],
    );
    return true;
  }

  if (tranches.length === 0) return false;
  let reste = centiemes(-ecart);
  for (const [i, t] of tranches.entries()) {
    if (reste <= 0) break;
    const pris = i === tranches.length - 1 ? reste : Math.min(reste, Math.max(0, t.solde));
    if (pris <= 0) continue;
    await modifier(t, -pris);
    reste = centiemes(reste - pris);
  }
  return true;
}

/* ---------- Lecture (Espace Utilisateur, Lot 2) ---------- */

export type TrancheAffichee = {
  compteur: CompteurRepos;
  periodeDebut: string;
  periodeFin: string;
  expireLe: string;
  solde: number;
  /** RTT : période de référence pas encore close (« En cours (N) ») ; JDR : année civile en cours. */
  enCours: boolean;
};

export type EtatRepos = {
  /** Compteur acquis par le cycle actuel (table centrale) : null = temps plein 35h. */
  cycle: CompteurRepos | null;
  libelleCycle: string | null;
  tranches: TrancheAffichee[];
  /** Cycle actuel à RTT / JDR, ou reliquat encore utilisable d'un ancien cycle. */
  droits: boolean;
  /** Cycle actuel en forfait jours : calcul des JDR de l'année en cours, pour une année complète. */
  jdr: DetailJdr | null;
};

/** Cycle actuel et tranches non périmées d'un salarié (à lire après `synchroniserRepos`). */
export async function lireRepos(id: number, q: Requeteur = db()): Promise<EtatRepos> {
  const aujourdhui = aujourdhuiParis();
  // Requêtes séquentielles : un client de transaction n'exécute qu'une requête à la fois (pg). `q` peut être un tel client.
  const { rows } = await q.query<{ cycle: string }>("select cycle_travail as cycle from public.collaborateurs where id_collaborateur = $1", [id]);
  const tranches = await tranchesActives(q, id);
  const cycles = await lireCycles(q);
  const p = cycles.get(rows[0]?.cycle ?? "");
  const annee = Number(aujourdhui.slice(0, 4));
  const jdr = p?.forfait ? detailJdr(annee, p.joursForfait, (await lireFeriesOuvres(q))(annee)) : null;
  const cycle = typeRepos(p);
  const affichees = tranches.map((t) => ({
    compteur: t.compteur,
    periodeDebut: t.debut,
    periodeFin: t.fin,
    expireLe: t.expire,
    solde: centiemes(t.solde),
    enCours: aujourdhui <= t.fin,
  }));
  return {
    cycle,
    libelleCycle: p?.libelle ?? null,
    tranches: affichees,
    droits: cycle !== null || affichees.some((t) => t.solde > 0),
    jdr,
  };
}
