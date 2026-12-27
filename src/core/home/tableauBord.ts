import "server-only";
import { db } from "@/core/db";
import { candidatureConservee } from "@/core/securite";
import { EN_POSTE } from "@/core/auth/session";

/**
 * Lectures (seule) du tableau de bord d'accueil. Toutes les requêtes sont paramétrées ($1…)
 * et lisent la table centrale `collaborateurs` ; aucune écriture.
 * Une table absente ou vide ne casse pas la page : chaque lecture a une valeur de repli.
 */

/** Date du jour à Paris, comme la condition EN_POSTE. */
const AUJOURDHUI = "(now() at time zone 'Europe/Paris')::date";

async function sur<T>(lecture: () => Promise<T>, repli: T, nom: string): Promise<T> {
  try {
    return await lecture();
  } catch (e) {
    console.error(`Tableau de bord — lecture « ${nom} » impossible :`, (e as Error).message);
    return repli;
  }
}

const nombre = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/* ---------------------------------------------------------------- Soldes */

export type Soldes = {
  cp: number | null;
  rtt: number | null;
  recup: number | null;
  /** Masquage selon le cycle et le contrat (règles GTA). */
  afficherRtt: boolean;
  afficherRecup: boolean;
};

const SANS_COMPTEURS = ["Stage", "Freelance"];

export const lireSoldes = (id: number) =>
  sur<Soldes>(
    async () => {
      const { rows } = await db().query(
        `select c.solde_cp, c.solde_rtt, c.cycle_travail, c.type_contrat, r.solde_heures_recup
           from public.collaborateurs c
           left join public.gta_compteurs_recup r on r.id_collaborateur = c.id_collaborateur
          where c.id_collaborateur = $1`,
        [id],
      );
      const l = rows[0];
      if (!l) return { cp: null, rtt: null, recup: null, afficherRtt: false, afficherRecup: false };
      const sansCompteurs = SANS_COMPTEURS.includes(l.type_contrat);
      return {
        cp: nombre(l.solde_cp),
        rtt: nombre(l.solde_rtt),
        recup: nombre(l.solde_heures_recup) ?? 0,
        afficherRtt: !sansCompteurs && l.cycle_travail !== "35H",
        afficherRecup: !sansCompteurs && l.cycle_travail !== "FORFAIT_JOURS",
      };
    },
    { cp: null, rtt: null, recup: null, afficherRtt: false, afficherRecup: false },
    "soldes",
  );

/* ------------------------------------------------- Dernières demandes */

export type Statut = "EN_ATTENTE" | "VALIDEE" | "REFUSEE" | "ANNULEE" | "CLOTURE";
export type DerniereDemande = {
  cle: string;
  origine: "GTA" | "DOCUMENT" | "TICKET";
  libelle: string;
  statut: Statut;
  date: string;
  lien: string;
};

const STATUTS: Record<string, Statut> = {
  BROUILLON: "EN_ATTENTE",
  EN_ATTENTE: "EN_ATTENTE",
  TELEVERSEMENT: "EN_ATTENTE",
  OUVERT: "EN_ATTENTE",
  EN_COURS: "EN_ATTENTE",
  EN_ATTENTE_REPONSE: "EN_ATTENTE",
  VALIDEE: "VALIDEE",
  VALIDE: "VALIDEE",
  REFUSEE: "REFUSEE",
  REFUSE: "REFUSEE",
  ANNULEE: "ANNULEE",
  CLOTURE: "CLOTURE",
};

/** 3 demandes les plus récentes du salarié : GTA, documents déposés et tickets RH confondus. */
export const lireDernieresDemandes = (id: number) =>
  sur<DerniereDemande[]>(
    async () => {
      const { rows } = await db().query(
        `select * from (
           select 'GTA' as origine, d.id::text as id, d.type_demande as type, d.statut, d.created_at as date
             from public.gta_demandes d where d.id_collaborateur = $1 and d.statut <> 'BROUILLON'
           union all
           select 'DOCUMENT', a.id::text, a.categorie, a.statut, a.date_depot
             from public.adp_documents a where a.matricule = $1 and a.statut <> 'TELEVERSEMENT'
           union all
           select 'TICKET', t.id::text, t.objet, t.statut, t.date_creation
             from public.adp_tickets t where t.matricule_salarie = $1
         ) x order by x.date desc nulls last limit 3`,
        [id],
      );
      return rows.map((r) => ({
        cle: `${r.origine}-${r.id}`,
        origine: r.origine,
        libelle:
          r.origine === "GTA"
            ? libelleType(r.type)
            : r.origine === "DOCUMENT"
              ? `Document : ${LIBELLES_DOCUMENT[r.type] ?? "autre"}`
              : `Ticket : ${r.type}`,
        statut: STATUTS[r.statut] ?? "EN_ATTENTE",
        date: new Date(r.date).toISOString(),
        lien:
          r.origine === "GTA" ? "/gta" : r.origine === "DOCUMENT" ? "/administration/mon-dossier?onglet=documents" : `/mes-echanges/tickets/${r.id}`,
      }));
    },
    [],
    "dernières demandes",
  );

const LIBELLES_DOCUMENT: Record<string, string> = {
  IDENTITE: "pièce d'identité",
  RIB: "RIB",
  SECURITE_SOCIALE: "sécurité sociale",
  DOMICILE: "justificatif de domicile",
  TRANSPORT: "titre de transport",
  AUTRE: "autre",
};

const LIBELLES_GTA: Record<string, string> = {
  CP: "Congés payés",
  RTT: "RTT / JDR",
  CET: "Prise sur CET",
  RECUPERATION: "Récupération",
  TELETRAVAIL: "Télétravail",
  HEURES_SUP: "Heures supplémentaires",
  MALADIE: "Arrêt maladie",
  FORMATION_PAYEE: "Formation",
  CONTRAT_ECOLE: "École / alternance",
  CONGE_SABBATIQUE: "Congé sabbatique",
  PREAVIS: "Préavis en cours",
};

/** Libellé du salarié pour SA propre demande. */
const libelleType = (t: string) =>
  LIBELLES_GTA[t] ?? t.charAt(0) + t.slice(1).toLowerCase().replaceAll("_", " ");

/**
 * Libellé neutre pour la demande d'un AUTRE salarié (RGPD) : le motif d'une absence
 * (maladie, décès, handicap…) n'est jamais affiché, seulement « Absence ».
 */
export const libelleNeutre = (t: string) =>
  ({ CP: "Congés payés", RTT: "RTT / JDR", TELETRAVAIL: "Télétravail", HEURES_SUP: "Heures supplémentaires" })[t] ??
  "Absence";

/* ------------------------------------------------- Équipe aujourd'hui */

export type EtatJour = "ABSENT" | "TELETRAVAIL" | null;
export type MembreEquipe = { id: number; prenom: string; nom: string; etat: EtatJour };

/**
 * Salariés présents rattachés au manager `idManager` (sauf `exclure`), avec leur état du jour.
 * Seul l'état neutre est renvoyé (Absent / Télétravail), jamais le motif.
 */
export const lireEquipeDuJour = (idManager: number | null, exclure: number) =>
  idManager === null
    ? Promise.resolve<MembreEquipe[]>([])
    : sur<MembreEquipe[]>(
        async () => {
          const { rows } = await db().query(
            `select c.id_collaborateur as id, c.prenom, c.nom,
                    (select case when bool_or(d.type_demande <> 'TELETRAVAIL') then 'ABSENT'
                                 when count(*) > 0 then 'TELETRAVAIL' end
                       from public.gta_demandes d
                      where d.id_collaborateur = c.id_collaborateur
                        and d.statut in ('VALIDEE', 'EN_ATTENTE')
                        and d.type_demande not in ('HEURES_SUP', 'PREAVIS')
                        and d.date_debut <= ${AUJOURDHUI} and d.date_fin >= ${AUJOURDHUI}) as etat
               from public.collaborateurs c
              where c.id_manager = $1 and c.id_collaborateur <> $2 and ${EN_POSTE}
              order by c.nom, c.prenom`,
            [idManager, exclure],
          );
          return rows;
        },
        [],
        "équipe du jour",
      );

export const lireIdManager = (id: number) =>
  sur<number | null>(
    async () => {
      const { rows } = await db().query("select id_manager from public.collaborateurs where id_collaborateur = $1", [id]);
      return rows[0]?.id_manager ?? null;
    },
    null,
    "manager",
  );

/* ------------------------------------------------- Validations manager */

export type DemandeAValider = { id: number; salarie: string; libelle: string; du: string; au: string };

export const lireValidationsEquipe = (idManager: number) =>
  sur<{ total: number; recentes: DemandeAValider[] }>(
    async () => {
      const { rows } = await db().query(
        `select d.id, c.prenom || ' ' || c.nom as salarie, d.type_demande,
                d.date_debut::text as du, d.date_fin::text as au, count(*) over () as total
           from public.gta_demandes d join public.collaborateurs c using (id_collaborateur)
          where d.statut = 'EN_ATTENTE' and c.id_manager = $1 and ${EN_POSTE}
          order by d.created_at desc limit 3`,
        [idManager],
      );
      return {
        total: Number(rows[0]?.total ?? 0),
        recentes: rows.map((r) => ({ id: r.id, salarie: r.salarie, libelle: libelleNeutre(r.type_demande), du: r.du, au: r.au })),
      };
    },
    { total: 0, recentes: [] },
    "validations équipe",
  );

/* ------------------------------------------------- Recrutement */

const CANDIDATURE_ACTIVE =
  `k.statut not in ('FINALISEE', 'REFUSEE') and k.fusionnee_dans is null and k.anonymisee_le is null and ${candidatureConservee("k")}`;

export const lireRecrutementManager = (id: number) =>
  sur(
    async () => {
      const { rows } = await db().query(
        `with offres as (
           select o.id, o.statut from public.recrutement_offres o
            where o.id_manager = $1
               or o.id_demande in (select id from public.recrutement_demandes
                                    where id_demandeur = $1 or id_manager_equipe = $1)
         )
         select
           (select count(*) from public.recrutement_demandes
             where (id_demandeur = $1 or id_manager_equipe = $1)
               and statut in ('SOUMISE', 'EN_ATTENTE_VALIDATION', 'ANALYSE_RH', 'COMPLEMENT'))::int as demandes,
           (select count(*) from offres where statut = 'PUBLIEE')::int as offres,
           (select count(*) from public.recrutement_candidatures k
             where k.id_offre in (select id from offres) and ${CANDIDATURE_ACTIVE})::int as candidatures`,
        [id],
      );
      return rows[0] as { demandes: number; offres: number; candidatures: number };
    },
    { demandes: 0, offres: 0, candidatures: 0 },
    "recrutement manager",
  );

export const lireRecrutementRh = () =>
  sur(
    async () => {
      const { rows } = await db().query(
        `select
           (select count(*) from public.recrutement_offres where statut = 'PUBLIEE')::int as offres,
           (select count(*) from public.recrutement_candidatures k where ${CANDIDATURE_ACTIVE})::int as candidatures`,
      );
      return rows[0] as { offres: number; candidatures: number };
    },
    { offres: 0, candidatures: 0 },
    "recrutement RH",
  );

/* ------------------------------------------------- RH / Admin */

export const CONTRATS = ["CDI", "CDD", "Alternance", "Stage", "Freelance"] as const;

/** Effectif présent (date de fin de contrat non passée), réparti par type de contrat. */
export const lireEffectif = () =>
  sur(
    async () => {
      const { rows } = await db().query<{ type_contrat: string; n: number }>(
        `select c.type_contrat, count(*)::int as n from public.collaborateurs c where ${EN_POSTE} group by 1`,
      );
      const parContrat = Object.fromEntries(CONTRATS.map((t) => [t, rows.find((r) => r.type_contrat === t)?.n ?? 0]));
      return { total: rows.reduce((s, r) => s + r.n, 0), parContrat };
    },
    { total: 0, parContrat: Object.fromEntries(CONTRATS.map((t) => [t, 0])) },
    "effectif",
  );

export const lireActionsRh = (id: number) =>
  sur(
    async () => {
      const { rows } = await db().query(
        `select
           (select count(*) from public.gta_demandes where statut = 'EN_ATTENTE')::int as gta,
           (select count(*) from public.adp_documents where statut = 'EN_ATTENTE')::int as documents,
           (select count(*) from public.adp_tickets where statut <> 'CLOTURE')::int as tickets`,
      );
      return { ...(rows[0] as { gta: number; documents: number; tickets: number }), nonLus: await compterNonLus(id) };
    },
    { gta: 0, documents: 0, tickets: 0, nonLus: 0 },
    "actions RH",
  );

/** Messages et notifications non lus de « Mes échanges » (hors corbeille). */
export const compterNonLus = (id: number) =>
  sur(
    async () => {
      const { rows } = await db().query(
        "select count(*)::int as n from public.alertes where id_destinataire = $1 and not lu and deleted_at is null",
        [id],
      );
      return rows[0].n as number;
    },
    0,
    "non lus",
  );
