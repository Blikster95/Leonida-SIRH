import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { salarieConserve } from "@/core/securite";
import { exigerUtilisateur, type Utilisateur } from "@/core/auth/session";
import { emploiContinu, type BornesPeriode } from "./emploiContinu";
import { libelleCycle } from "./libellesCycles";
import { referentielsMigres } from "./referentiels";
import type { CollaborateurResume } from "./types";
import { aujourdhuiParis } from "@/core/outils";
import {
  POSTE_RH_REFERENT,
  POSTES_RRH,
  type CycleContrat,
  type Periode,
  type Rattachable,
  type Rattachables,
} from "./reglesContrat";

/** Gestion des contrats : salariés du service RH et profils RH_ADMIN uniquement. */
export const accesContrats = (u: Pick<Utilisateur, "role" | "code_service">) => u.role === "RH_ADMIN" || u.code_service === "RH";

/** Bloque la route (404) et toute action pour les autres salariés et managers. */
export async function exigerAccesContrats(): Promise<Utilisateur> {
  const u = await exigerUtilisateur();
  if (!accesContrats(u)) notFound();
  return u;
}

/** Tous les salariés dont le dossier est encore conservé, lus une fois par requête. */
export const listerSalariesContrats = cache(async (): Promise<CollaborateurResume[]> => {
  await exigerAccesContrats();
  const { rows } = await db().query<CollaborateurResume>(
    `select c.id_collaborateur, c.nom, c.prenom, c.email, c.type_contrat, c.code_service,
            c.intitule_poste, c.date_embauche::text, c.date_fin_contrat::text
       from public.collaborateurs c where ${salarieConserve("c")} order by c.nom, c.prenom`,
  );
  return rows;
});

/** Identité et dates centrales du salarié sélectionné (récapitulatif en haut de l'ADP). */
export async function lireResumeSalarie(id: number) {
  await exigerAccesContrats();
  const { rows } = await db().query<{ nom: string; prenom: string; date_embauche: string; date_fin_contrat: string | null }>(
    `select c.nom, c.prenom, c.date_embauche::text, c.date_fin_contrat::text from public.collaborateurs c
      where c.id_collaborateur = $1 and ${salarieConserve("c")}`,
    [id],
  );
  return rows[0] ?? null;
}

/** Liste allégée pour la recherche commune de l'ADP : matricule, nom, prénom, service, sortie. */
export async function listerSalariesRecherche() {
  const jour = aujourdhuiParis();
  return (await listerSalariesContrats()).map(({ id_collaborateur, nom, prenom, code_service, date_fin_contrat }) => ({
    id_collaborateur,
    nom,
    prenom,
    code_service,
    // Sorti : date de fin passée (le jour de sortie reste un jour de présence, comme PRESENT).
    date_sortie: date_fin_contrat && date_fin_contrat < jour ? date_fin_contrat : null,
  }));
}

/**
 * Salariés proposés à l'export, avec `present` : contrat actuel commencé, sans date de fin ou non encore terminé (mêmes règles que
 * le récapitulatif de l'ADP, `emploiContinu` ; sans période de contrat, les dates de la fiche centrale font foi).
 */
export async function listerSalariesExport() {
  await exigerAccesContrats();
  const jour = aujourdhuiParis();
  const [salaries, { rows }] = await Promise.all([
    listerSalariesContrats(),
    db().query<{ id: number } & BornesPeriode>("select id_collaborateur as id, date_debut::text, date_fin::text from public.adp_periodes_contrat"),
  ]);
  const periodes = Map.groupBy(rows, (p) => p.id);
  return salaries.map((s) => {
    const emploi = emploiContinu(periodes.get(s.id_collaborateur) ?? [], s.date_embauche, s.date_fin_contrat, jour);
    const present = emploi.debut <= jour && (emploi.fin === null || emploi.fin >= jour);
    return { id: s.id_collaborateur, nom: s.nom, prenom: s.prenom, code_service: s.code_service, present };
  });
}
export type SalarieExport = Awaited<ReturnType<typeof listerSalariesExport>>[number];

/** Années proposées à l'export, de la plus récente à la première embauche ; l'an prochain couvre les arrivées et les sorties déjà prévues. */
export async function listerAnneesExport(): Promise<number[]> {
  const cette = Number(aujourdhuiParis().slice(0, 4));
  const premiere = (await listerSalariesContrats()).reduce((min, s) => Math.min(min, Number(s.date_embauche.slice(0, 4))), cette);
  return Array.from({ length: cette + 2 - premiere }, (_, i) => cette + 1 - i);
}

export type SalarieContrat = {
  id_collaborateur: number;
  nom: string;
  prenom: string;
  code_service: string;
  intitule_poste: string;
  type_contrat: string;
  cycle_travail: string;
  date_embauche: string;
  lieu_travail: string | null;
  id_manager: number | null;
};

export const lireSalarieContrat = cache(async (id: number): Promise<SalarieContrat | null> => {
  await exigerAccesContrats();
  const { rows } = await db().query<SalarieContrat>(
    `select id_collaborateur, nom, prenom, code_service, intitule_poste, type_contrat, cycle_travail, date_embauche::text, lieu_travail,
            id_manager
       from public.collaborateurs c where c.id_collaborateur = $1 and ${salarieConserve("c")}`,
    [id],
  );
  return rows[0] ?? null;
});

// Dernière période sans terme : la sortie connue de la seule fiche centrale (import initial) y est affichée, donc corrigeable et effaçable.
const SELECT_PERIODES = `
  select id::int, type_contrat, date_debut::text,
         coalesce(date_fin, (select c.date_fin_contrat from public.collaborateurs c
                              where c.id_collaborateur = $1 and c.date_fin_contrat >= date_debut
                                and id = (select d.id from public.adp_periodes_contrat d where d.id_collaborateur = $1
                                           order by d.date_debut desc, d.id desc limit 1)))::text as date_fin, code_service, intitule_poste, categorie, statut_cadre,
         cycle_travail, etp::float8, salaire_brut::float8, essai_fin_prevue::text, essai_conserve,
         essai_fin_manuelle::text, essai_renouvelable, anciennete_manuelle::text, lieu_travail, avenant_motif,
         manager_id, rh_referent_id, rrh_referent_id
    from public.adp_periodes_contrat
   where id_collaborateur = $1
     and exists (select 1 from public.collaborateurs c where c.id_collaborateur = $1 and ${salarieConserve("c")})
   order by date_debut, id`;

const lirePeriodesAffichees = cache(async (id: number): Promise<Periode[]> => (await db().query<Periode>(SELECT_PERIODES, [id])).rows);

/**
 * Périodes du salarié, dans l'ordre chronologique (le numéro affiché en découle) ; aucune si son dossier est échu. Lues une fois
 * par requête, sauf avec `client` : relecture dans une transaction.
 */
export async function lirePeriodes(id: number, client?: PoolClient): Promise<Periode[]> {
  return client ? (await client.query<Periode>(SELECT_PERIODES, [id])).rows : lirePeriodesAffichees(id);
}

/** Dossier existant et encore conservé : à vérifier avant toute écriture sur les contrats d'un salarié. */
export async function salarieModifiable(client: PoolClient, id: number): Promise<boolean> {
  const { rowCount } = await client.query(`select 1 from public.collaborateurs c where c.id_collaborateur = $1 and ${salarieConserve("c")}`, [id]);
  return rowCount === 1;
}

/** Intitulés de poste actifs par service (menu déroulant filtré ; référentiel du Paramétrage). */
export async function lirePostes(): Promise<Record<string, string[]>> {
  const { rows } = await db().query<{ code_service: string; intitule: string }>(
    (await referentielsMigres())
      ? "select code_service, intitule from public.adp_postes where actif order by code_service, intitule"
      : "select code_service, intitule from public.adp_postes order by code_service, intitule",
  );
  const postes: Record<string, string[]> = {};
  for (const r of rows) (postes[r.code_service] ??= []).push(r.intitule);
  return postes;
}

/** Cycles de la GTA (lecture seule de gta_cycles_travail) : codes réels 35H, 39H, FORFAIT_JOURS. */
export async function lireCyclesContrat(): Promise<CycleContrat[]> {
  const { rows } = await db().query<{ code: string; libelle: string; rtt_annuels: number; heures_hebdo: number | null; est_forfait_jours: boolean; actif: boolean }>(
    `select code, libelle, rtt_annuels::float8, heures_hebdo::float8, est_forfait_jours, actif
       from public.gta_cycles_travail order by est_forfait_jours, heures_hebdo, code`,
  );
  return rows.map((r) => ({
    code: r.code,
    libelle: libelleCycle(r.code, r.libelle, r.rtt_annuels) + (r.actif ? "" : " (inactif)"),
    heures_hebdo: r.heures_hebdo,
    est_forfait_jours: r.est_forfait_jours,
  }));
}

/** Salariés présents à la date du jour (Paris) : condition SQL sur l'alias donné. */
const present = (alias: string) =>
  `(${alias}.date_fin_contrat is null or ${alias}.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)`;

/**
 * Listes des menus Manager, RH référent et RRH référent (salariés présents). Le formulaire filtre les managers
 * par service ; la Direction (DIR) reste proposée à part, car les responsables de service lui sont rattachés.
 */
export async function lireRattachables(periodes: Periode[] = []): Promise<Rattachables> {
  await exigerAccesContrats();
  // Salariés déjà rattachés aux périodes (y compris sortis) : libellés des valeurs absentes des menus.
  const ids = [...new Set(periodes.flatMap((p) => [p.manager_id, p.rh_referent_id, p.rrh_referent_id]).filter((i): i is number => i !== null))];
  const lireReferences = db().query<Rattachable>(
    `select id_collaborateur as id, nom, prenom, intitule_poste, code_service
       from public.collaborateurs where id_collaborateur = any($1::int[])`,
    [ids],
  );
  const lirePresents = db().query<Rattachable & { manager: boolean; rh: boolean; rrh: boolean }>(
    `select c.id_collaborateur as id, c.nom, c.prenom, c.intitule_poste, c.code_service,
            (c.profil_acces = 'MANAGER'
              or c.intitule_poste ~* '^(responsable|directeur|directrice|chef|dsi)'
              or exists (select 1 from public.collaborateurs s
                          where s.id_manager = c.id_collaborateur and s.id_collaborateur <> c.id_collaborateur and ${present("s")})) as manager,
            (c.code_service = 'RH' and lower(c.intitule_poste) = $1) as rh,
            (c.code_service = 'RH' and lower(c.intitule_poste) = any($2::text[])) as rrh
       from public.collaborateurs c
      where ${present("c")}
      order by c.nom, c.prenom`,
    [POSTE_RH_REFERENT, POSTES_RRH],
  );
  const [{ rows: references }, { rows }] = await Promise.all([lireReferences, lirePresents]);
  const liste = (cle: "manager" | "rh" | "rrh") =>
    rows.filter((r) => r[cle]).map(({ id, nom, prenom, intitule_poste, code_service }) => ({ id, nom, prenom, intitule_poste, code_service }));
  // RRH : le poste « Responsable administration du personnel » prime sur « Responsable RH ».
  const rrh = liste("rrh");
  const rrhAdp = rrh.filter((r) => r.intitule_poste.toLowerCase() === POSTES_RRH[0]);
  return { managers: liste("manager"), rh: liste("rh"), rrh: rrhAdp.length ? rrhAdp : rrh, references };
}

/**
 * Date de sortie de la fiche centrale qui ne vient d'aucun contrat (départ d'un CDI, dont la période n'a pas de terme) ; null sinon.
 * À lire AVANT de modifier les périodes, puis à transmettre à `synchroniserSalarie` : sans elle, enregistrer le contrat d'un
 * salarié parti effacerait sa sortie et rouvrirait son accès. Verrouille la fiche jusqu'à la fin de la transaction.
 */
export async function lireSortieHorsContrat(client: PoolClient, id: number): Promise<string | null> {
  const { rows } = await client.query<{ sortie: string | null }>(
    `select case when (select p.date_fin from public.adp_periodes_contrat p where p.id_collaborateur = c.id_collaborateur
                       order by p.date_debut desc, p.id desc limit 1) is null then c.date_fin_contrat end::text as sortie
       from public.collaborateurs c where c.id_collaborateur = $1 for update`,
    [id],
  );
  return rows[0]?.sortie ?? null;
}

/**
 * Recopie la période en vigueur aujourd'hui (la plus récente déjà commencée ; à défaut, la première à venir)
 * dans la table centrale des salariés : poste, service, type de contrat, cycle de travail, statut cadre, lieu de travail,
 * manager et date d'ancienneté qui fait foi (manuelle si renseignée, sinon date d'embauche). Un avenant à effet futur
 * n'est donc pas reporté dans le dossier avant sa date d'effet. Sans période, le dossier n'est pas modifié.
 *
 * Date de fin (accès, effectif, conservation) : toujours celle de la DERNIÈRE période, même à venir. Corriger un ancien contrat ne
 * la change donc pas, et un CDD déjà renouvelé ne coupe pas l'accès à son premier terme. Dernière période sans terme : aucune date
 * de fin, sauf `sortieHorsContrat` (`lireSortieHorsContrat`) si elle tombe pendant cette période.
 *
 * Retour d'un ancien salarié : si la sortie précède la dernière période, elle devient d'abord la fin de l'ancien contrat, qui n'en avait
 * pas. Sinon il paraîtrait n'être jamais parti, et son accès rouvrirait avant son retour (`EN_POSTE`). Sans ancien contrat (freelance),
 * la date d'embauche devient celle du premier contrat.
 */
export async function synchroniserSalarie(client: PoolClient, id: number, sortieHorsContrat: string | null) {
  if (sortieHorsContrat) {
    const retour = "(select max(d.date_debut) from public.adp_periodes_contrat d where d.id_collaborateur = $1)";
    await client.query(
      `update public.adp_periodes_contrat p set date_fin = $2::date, modifie_le = now()
        where p.id = (select a.id from public.adp_periodes_contrat a where a.id_collaborateur = $1 and a.date_debut <= $2::date
                       order by a.date_debut desc, a.id desc limit 1)
          and (p.date_fin is null or p.date_fin > $2::date) and $2::date < ${retour}`,
      [id, sortieHorsContrat],
    );
    await client.query(
      `update public.collaborateurs set date_embauche = ${retour}, updated_at = now()
        where id_collaborateur = $1 and $2::date < ${retour}
          and not exists (select 1 from public.adp_periodes_contrat a where a.id_collaborateur = $1 and a.date_debut <= $2::date)`,
      [id, sortieHorsContrat],
    );
  }
  await client.query(
    `update public.collaborateurs c
        set intitule_poste = p.intitule_poste, code_service = p.code_service, type_contrat = p.type_contrat,
            cycle_travail = p.cycle_travail, statut_cadre = p.statut_cadre, lieu_travail = p.lieu_travail,
            id_manager = p.manager_id,
            date_fin_contrat = coalesce(d.date_fin, case when $2::date >= d.date_debut then $2::date end),
            date_anciennete = coalesce(p.anciennete_manuelle, c.date_embauche), updated_at = now()
       from (select * from public.adp_periodes_contrat, (select (now() at time zone 'Europe/Paris')::date as jour) j
              where id_collaborateur = $1
              order by (date_debut <= j.jour) desc, case when date_debut <= j.jour then date_debut end desc nulls last, date_debut, id desc
              limit 1) p,
            (select date_debut, date_fin from public.adp_periodes_contrat
              where id_collaborateur = $1 order by date_debut desc, id desc limit 1) d
      where c.id_collaborateur = $1`,
    [id, sortieHorsContrat],
  );
}

/**
 * Lieux de travail proposés (contrat et avenant « Mobilité géographique ») : sites actifs du Paramétrage ;
 * avant la migration 0035, les lieux déjà saisis.
 */
export async function lireLieux(): Promise<string[]> {
  if (await referentielsMigres()) {
    const { rows } = await db().query<{ libelle: string }>("select libelle from public.param_adp_sites where actif order by libelle");
    return rows.map((r) => r.libelle);
  }
  const { rows } = await db().query<{ lieu: string }>(
    `select lieu from (select lieu_travail as lieu from public.adp_periodes_contrat
                       union select lieu_travail from public.collaborateurs) l
      where lieu is not null order by lieu`,
  );
  return rows.map((r) => r.lieu);
}
