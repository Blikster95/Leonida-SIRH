import "server-only";
import { cache } from "react";
import type { PoolClient } from "pg";
import { redirect } from "next/navigation";
import { acquitterPourTous, creerAlerte, type NouvelleAlerte } from "@/core/alertes";
import { nomPropre } from "@/core/auth/identite";
import { EN_POSTE, exigerUtilisateur, PRESENT, type Utilisateur } from "@/core/auth/session";
import { db } from "@/core/db";
import { aujourdhuiParis } from "@/core/outils";
import { salarieConserve } from "@/core/securite";
import { estOuvre, lireEssais, lireFermetures, numeroJour, versFermetures, type Essai } from "@/workflows/integration";
import { exigerParcours } from "./embauches";
import {
  DEMI_JOURNEES,
  ELEMENTS,
  ENTRETIENS_EQUIPE,
  REGLES_ENTRETIEN,
  TYPES_ENTRETIEN,
  entretiensAttendus,
  lienEntretien,
  type CreneauJournee,
  type DemiJournee,
  type EntretienAttendu,
  type StatutElement,
  type StatutEntretien,
  type TypeEntretien,
} from "./reglesIntegration";

/*
 * Intégration : checklist d'arrivée, journée d'intégration et entretiens de période d'essai (migration 0064). La fin d'essai en vigueur est
 * toujours celle du contrat (ADP) ; le manager, celui de la fiche centrale. Ouvrir un écran n'écrit jamais rien.
 */

type Requeteur = Pick<PoolClient, "query">;

/** La migration 0064 est appliquée ; sinon les écrans l'indiquent, et l'embauche se fait sans programmer d'entretien. */
export const integrationMigree = cache(async (): Promise<boolean> => {
  const { rows } = await db().query<{ ok: boolean }>("select to_regclass('public.parcours_renouvellements_essai') is not null as ok");
  return Boolean(rows[0]?.ok);
});

/** Jours ouvrés du planning : hors week-ends, jours fériés, ponts et fermetures. */
export async function lireJoursOuvres(): Promise<(iso: string) => boolean> {
  const fermetures = versFermetures(await lireFermetures());
  return (iso) => {
    const n = numeroJour(iso);
    return n !== null && estOuvre(n, fermetures);
  };
}

/* ---------------------------------------------------------------- Entretiens : programmation */

type LigneEntretien = {
  id: number; salarie: number; type: TypeEntretien; date: string; creneau: DemiJournee; statut: StatutEntretien; debut: string; fin: string;
  valideLe: string | null; validePar: string | null;
};
type LigneRenouvellement = { salarie: number; debut: string; ancienne: string; nouvelle: string; le: string; par: string | null };

/** « prénom|nom », mis en forme par `auteur` : les noms sont en majuscules en base. */
const NOM = (alias: string) => `case when ${alias}.id_collaborateur is not null then ${alias}.prenom || '|' || ${alias}.nom end`;
const auteur = (v: string | null) => {
  const [prenom, nom] = v?.split("|") ?? [];
  return nom === undefined ? null : `${prenom} ${nomPropre(nom)}`;
};
const LE = (colonne: string) => `to_char(${colonne} at time zone 'Europe/Paris', 'YYYY-MM-DD')`;

const lireEntretiens = async (ids: number[], q: Requeteur = db()): Promise<LigneEntretien[]> =>
  (
    await q.query<LigneEntretien>(
      `select e.id::int, e.id_collaborateur as salarie, e.type, e.date_prevue::text as date, e.creneau, e.statut, e.debut_contrat::text as debut,
              e.fin_essai::text as fin, ${LE("e.valide_le")} as "valideLe", ${NOM("v")} as "validePar"
         from public.parcours_entretiens_essai e left join public.collaborateurs v on v.id_collaborateur = e.valide_par
        where e.id_collaborateur = any($1::int[]) order by e.date_prevue, e.id`,
      [ids],
    )
  ).rows.map((r) => ({ ...r, validePar: auteur(r.validePar) }));

const lireRenouvellements = async (ids: number[], q: Requeteur = db()): Promise<LigneRenouvellement[]> =>
  (
    await q.query<LigneRenouvellement>(
      `select r.id_collaborateur as salarie, r.debut_contrat::text as debut, r.ancienne_fin::text as ancienne, r.nouvelle_fin::text as nouvelle,
              ${LE("r.renouvele_le")} as le, ${NOM("a")} as par
         from public.parcours_renouvellements_essai r left join public.collaborateurs a on a.id_collaborateur = r.renouvele_par
        where r.id_collaborateur = any($1::int[])`,
      [ids],
    )
  ).rows.map((r) => ({ ...r, par: auteur(r.par) }));

/** Entretiens à créer ou à recalculer : à venir, et absents ou calculés sur d'autres dates. Un entretien validé et déjà passé ne bouge plus. */
function aProgrammer(e: Essai, renouvellement: LigneRenouvellement | null, existants: LigneEntretien[], ouvre: (iso: string) => boolean): EntretienAttendu[] {
  // Départ d'un CDI déjà enregistré : plus d'entretien à prévoir.
  if (e.contrat === "CDI" && e.sortie) return [];
  const jour = aujourdhuiParis();
  const attendus = entretiensAttendus(
    { contrat: e.contrat, debut: e.debut, fin: renouvellement?.ancienne ?? e.fin, finRenouvelee: renouvellement ? e.fin : null },
    ouvre,
  );
  return attendus.filter((a) => {
    if (a.date < jour) return false;
    const x = existants.find((y) => y.type === a.type);
    if (!x || x.debut !== e.debut) return true;
    return x.fin !== a.finEssai && !(x.statut === "VALIDE" && x.date < jour);
  });
}

const duContrat = (e: Essai, liste: LigneRenouvellement[]) => liste.find((r) => r.salarie === e.id && r.debut === e.debut) ?? null;

/**
 * Programme, dans la transaction de l'appelant, les entretiens manquants ou à recalculer. Renvoie leurs identifiants, à passer à
 * `prevenirManagers` une fois la transaction validée.
 */
export async function programmerDans(c: PoolClient, salaries: number | number[]): Promise<number[]> {
  if (!(await integrationMigree())) return [];
  const ids = [salaries].flat();
  const ouvre = await lireJoursOuvres();
  const essais = await lireEssais(ids, c);
  const existants = await lireEntretiens(ids, c);
  const renouvellements = await lireRenouvellements(ids, c);
  const crees: number[] = [];
  for (const e of essais) {
    for (const a of aProgrammer(e, duContrat(e, renouvellements), existants.filter((x) => x.salarie === e.id), ouvre)) {
      const { rows } = await c.query<{ id: number }>(
        `insert into public.parcours_entretiens_essai (id_collaborateur, type, date_prevue, debut_contrat, fin_essai) values ($1, $2, $3, $4, $5)
         on conflict (id_collaborateur, type) do update
           set date_prevue = excluded.date_prevue, debut_contrat = excluded.debut_contrat, fin_essai = excluded.fin_essai, creneau = 'MATIN',
               statut = 'A_VALIDER', date_validee = null, valide_par = null, valide_le = null, cree_le = now()
         returning id::int`,
        [e.id, a.type, a.date, e.debut, a.finEssai],
      );
      crees.push(rows[0].id);
    }
  }
  return crees;
}

/** Arrivée déplacée : entretiens recalculés, et journée d'intégration retirée si elle tombe désormais avant l'arrivée. */
export async function decalerIntegration(c: PoolClient, id: number, arrivee: string): Promise<{ programmes: number[]; journeeRetiree: boolean }> {
  if (!(await integrationMigree())) return { programmes: [], journeeRetiree: false };
  const { rowCount } = await c.query("delete from public.parcours_journees_integration where id_collaborateur = $1 and date_journee < $2::date", [id, arrivee]);
  return { programmes: await programmerDans(c, id), journeeRetiree: Boolean(rowCount) };
}

/* ---------------------------------------------------------------- Notifications (après la transaction) */

const fr = (iso: string) => iso.split("-").reverse().join("/");

/** Une notification en échec n'annule pas l'action déjà enregistrée. */
export async function notifier(destinataires: number[], alerte: Omit<NouvelleAlerte, "destinataire" | "module" | "pastille">) {
  for (const destinataire of destinataires) {
    try {
      await creerAlerte({ ...alerte, intitule: alerte.intitule.slice(0, 200), destinataire, module: "ADP", pastille: alerte.niveau !== "VERT" });
    } catch (e) {
      console.error("alerte intégration", destinataire, e);
    }
  }
}

/** Alerte orange au manager pour chaque entretien à valider. Renvoie le nombre d'entretiens signalés (0 : aucun manager rattaché). */
export async function prevenirManagers(ids: number[]): Promise<number> {
  if (!ids.length) return 0;
  try {
    const { rows } = await db().query<{ id: number; type: TypeEntretien; date: string; creneau: DemiJournee; nom: string; prenom: string; manager: number }>(
      `select e.id::int, e.type, e.date_prevue::text as date, e.creneau, c.nom, c.prenom, c.id_manager as manager
         from public.parcours_entretiens_essai e join public.collaborateurs c using (id_collaborateur)
        where e.id = any($1::bigint[]) and e.statut = 'A_VALIDER' and c.id_manager is not null and c.id_manager <> c.id_collaborateur
        order by e.date_prevue`,
      [ids],
    );
    // Entretien recalculé ou relancé : l'ancienne notification n'a plus lieu d'être.
    await acquitterPourTous("ADP", ids.map(lienEntretien));
    for (const r of rows) {
      const nom = `${r.prenom} ${nomPropre(r.nom)}`;
      await notifier([r.manager], {
        niveau: "ORANGE",
        intitule: `Entretien à valider : ${nom}`,
        lien: lienEntretien(r.id),
        corps: `${TYPES_ENTRETIEN[r.type]} de ${nom}, proposé le ${fr(r.date)} (${DEMI_JOURNEES[r.creneau].toLowerCase()}). ${REGLES_ENTRETIEN[r.type]}. Validez cette date, ou choisissez-en une autre : le rendez-vous sera ensuite placé dans le planning du salarié.`,
      });
    }
    return rows.length;
  } catch (e) {
    console.error("alerte des managers", e);
    return 0;
  }
}

/** RH et RRH référents du salarié, en poste ; à défaut, les RH / Admin. `sauf` : auteur de l'action. */
export async function destinatairesRh(referents: number[], sauf: number): Promise<number[]> {
  const { rows } = await db().query<{ id: number; referent: boolean }>(
    `select c.id_collaborateur as id, c.id_collaborateur = any($1::int[]) as referent from public.collaborateurs c
      where (c.id_collaborateur = any($1::int[]) or c.profil_acces = 'RH_ADMIN') and ${EN_POSTE}`,
    [referents],
  );
  const retenus = rows.some((r) => r.referent) ? rows.filter((r) => r.referent) : rows;
  return retenus.map((r) => r.id).filter((id) => id !== sauf);
}

/* ---------------------------------------------------------------- Checklist et journée */

export type Element = {
  code: string;
  libelle: string;
  statut: StatutElement;
  dateRemise: string | null;
  valideLe: string | null;
  validePar: string | null;
  parSalarie: boolean;
};
export type Journee = { date: string; creneau: CreneauJournee; valideLe: string | null; validePar: string | null; parSalarie: boolean };

/** Checklist complète : les éléments jamais modifiés sont « En attente ». L'appelant garantit le droit de lire ce salarié. */
async function lireChecklist(id: number): Promise<{ elements: Element[]; journee: Journee | null }> {
  const [lus, { rows: journees }] = await Promise.all([
    db().query<Element>(
      `select x.code, x.libelle, x.statut, x.date_remise::text as "dateRemise", ${LE("x.valide_le")} as "valideLe", ${NOM("v")} as "validePar", x.valide_par_salarie as "parSalarie"
         from public.parcours_integration_elements x left join public.collaborateurs v on v.id_collaborateur = x.valide_par where x.id_collaborateur = $1 order by x.id`,
      [id],
    ),
    db().query<Journee>(
      `select x.date_journee::text as date, x.creneau, ${LE("x.valide_le")} as "valideLe", ${NOM("v")} as "validePar", x.valide_par_salarie as "parSalarie"
         from public.parcours_journees_integration x left join public.collaborateurs v on v.id_collaborateur = x.valide_par where x.id_collaborateur = $1`,
      [id],
    ),
  ]);
  const rows = lus.rows.map((r) => ({ ...r, validePar: auteur(r.validePar) }));
  return {
    elements: ELEMENTS.map(
      ({ code, libelle }) => rows.find((r) => r.code === code) ?? { code, libelle, statut: "EN_ATTENTE", dateRemise: null, valideLe: null, validePar: null, parSalarie: false },
    ),
    journee: journees[0] ? { ...journees[0], validePar: auteur(journees[0].validePar) } : null,
  };
}

/** « Mon espace » : checklist du salarié connecté, et d'aucun autre. */
export async function lireMonIntegration() {
  const u = await exigerUtilisateur();
  return { aujourdhui: aujourdhuiParis(), ...(await lireChecklist(u.id)) };
}

/* ---------------------------------------------------------------- Écrans du service RH */

export type SuiviListe = {
  id: number;
  nom: string;
  contrat: string;
  service: string;
  manager: string | null;
  debut: string;
  fin: string | null;
  /** Renouvellement possible jusqu'à cette date ; null sinon (hors CDI, déjà renouvelée, départ prévu…). */
  finMax: string | null;
  renouvelee: boolean;
  enCours: boolean;
  /** Éléments remis, sur `ELEMENTS.length`. */
  remis: number;
  /** Entretiens en attente de la validation du manager. */
  aValider: number;
  aProgrammer: boolean;
};

const enCours = (e: Essai, jour: string) => e.debut <= jour && e.fin !== null && e.fin >= jour;
const renouvelable = (e: Essai, r: LigneRenouvellement | null, jour: string) => (enCours(e, jour) && !e.sortie && !r ? e.finMax : null);

/** Périodes d'essai en cours, puis arrivées à venir (leur matériel se prépare avant). Par date de fin d'essai, puis d'arrivée. */
export async function lireSuivis(): Promise<SuiviListe[]> {
  await exigerParcours();
  const jour = aujourdhuiParis();
  const essais = (await lireEssais()).filter((e) => enCours(e, jour) || e.debut > jour);
  const ids = essais.map((e) => e.id);
  const [entretiens, renouvellements, remis, ouvre] = await Promise.all([
    lireEntretiens(ids),
    lireRenouvellements(ids),
    db().query<{ salarie: number; n: number }>(
      `select id_collaborateur as salarie, count(*)::int as n from public.parcours_integration_elements
        where statut = 'REMIS' and code = any($2::text[]) and id_collaborateur = any($1::int[]) group by 1`,
      [ids, ELEMENTS.map((x) => x.code)],
    ),
    lireJoursOuvres(),
  ]);
  return essais
    .map((e) => {
      const r = duContrat(e, renouvellements);
      const siens = entretiens.filter((x) => x.salarie === e.id);
      return {
        id: e.id,
        nom: e.nom,
        contrat: e.contrat,
        service: e.service,
        manager: e.manager?.nom ?? null,
        debut: e.debut,
        fin: e.fin,
        finMax: renouvelable(e, r, jour),
        renouvelee: r !== null,
        enCours: enCours(e, jour),
        remis: remis.rows.find((x) => x.salarie === e.id)?.n ?? 0,
        aValider: siens.filter((x) => x.debut === e.debut && x.statut === "A_VALIDER").length,
        aProgrammer: aProgrammer(e, r, siens, ouvre).length > 0,
      };
    })
    .sort((a, b) => Number(b.enCours) - Number(a.enCours) || (a.enCours ? (a.fin ?? "").localeCompare(b.fin ?? "") : a.debut.localeCompare(b.debut)));
}

export type Entretien = Pick<LigneEntretien, "id" | "type" | "date" | "creneau" | "statut" | "valideLe" | "validePar">;

/** Fiche de suivi d'un salarié présent ou à venir ; null s'il n'a pas de contrat ou n'existe pas. */
export async function lireSuivi(id: number) {
  await exigerParcours();
  const [e] = await lireEssais([id]);
  if (!e) return null;
  const jour = aujourdhuiParis();
  const [checklist, entretiens, renouvellements, ouvre] = await Promise.all([lireChecklist(id), lireEntretiens([id]), lireRenouvellements([id]), lireJoursOuvres()]);
  const r = duContrat(e, renouvellements);
  return {
    ...checklist,
    aujourdhui: jour,
    id: e.id,
    nom: e.nom,
    poste: e.poste,
    service: e.service,
    contrat: e.contrat,
    debut: e.debut,
    fin: e.fin,
    manager: e.manager?.nom ?? null,
    finMax: renouvelable(e, r, jour),
    renouvellement: r && { ancienne: r.ancienne, le: r.le, par: r.par },
    enCours: enCours(e, jour),
    entretiens: entretiens.filter((x) => x.debut === e.debut),
    aProgrammer: aProgrammer(e, r, entretiens, ouvre).length,
  };
}
export type Suivi = NonNullable<Awaited<ReturnType<typeof lireSuivi>>>;

/** Salariés dont un entretien manque ou doit être recalculé. */
export const lireAProgrammer = async (): Promise<number[]> => (await lireSuivis()).filter((s) => s.aProgrammer).map((s) => s.id);

/* ---------------------------------------------------------------- Écran du manager et planning */

/** Manager d'au moins un salarié présent ou à venir : seul `id_manager` compte, pas le profil. Sinon, retour à l'accueil. */
export async function exigerManagerDirect(): Promise<Utilisateur> {
  const u = await exigerUtilisateur();
  const { rowCount } = await db().query(`select 1 from public.collaborateurs c where c.id_manager = $1 and c.id_collaborateur <> $1 and ${PRESENT} limit 1`, [u.id]);
  return rowCount ? u : redirect("/accueil");
}

export type EntretienEquipe = Entretien & { nom: string; poste: string; debut: string; fin: string };

/** Entretiens des subordonnés directs du compte connecté : à valider, puis à venir ou passés depuis 30 jours au plus. */
export async function lireEntretiensEquipe(): Promise<EntretienEquipe[]> {
  const u = await exigerManagerDirect();
  const { rows } = await db().query<EntretienEquipe & { prenom: string }>(
    `select e.id::int, e.type, e.date_prevue::text as date, e.creneau, e.statut, ${LE("e.valide_le")} as "valideLe", null as "validePar",
            c.nom, c.prenom, c.intitule_poste as poste, e.debut_contrat::text as debut, e.fin_essai::text as fin
       from public.parcours_entretiens_essai e join public.collaborateurs c using (id_collaborateur)
      where c.id_manager = $1 and c.id_collaborateur <> $1 and ${PRESENT} and ${salarieConserve("c")} and e.date_prevue >= (now() at time zone 'Europe/Paris')::date - 30
      order by e.statut, e.date_prevue, c.nom, c.prenom`,
    [u.id],
  );
  return rows.map(({ prenom, ...r }) => ({ ...r, nom: `${prenom} ${nomPropre(r.nom)}` }));
}

/** Rendez-vous affiché dans « Mon planning » (GTA). */
export type RendezVous = {
  cle: string;
  date: string;
  creneau: CreneauJournee;
  titre: string;
  enAttente: boolean;
  /** Écran où le traiter ou le consulter. */
  lien: string;
};

/**
 * Rendez-vous d'un salarié entre deux dates : sa journée d'intégration, ses entretiens une fois validés par son manager et, s'il est
 * manager, ceux de ses subordonnés directs, à valider ou validés. `id` : toujours le compte connecté, fourni par le serveur.
 */
export async function lireRendezVous(id: number, debut: string, fin: string): Promise<RendezVous[]> {
  if (!(await integrationMigree())) return [];
  const [{ rows }, { rows: journees }] = await Promise.all([
    db().query<{ id: number; type: TypeEntretien; date: string; creneau: DemiJournee; statut: StatutEntretien; moi: boolean; nom: string; prenom: string }>(
      `select e.id::int, e.type, e.date_prevue::text as date, e.creneau, e.statut, c.id_collaborateur = $1 as moi, c.nom, c.prenom
         from public.parcours_entretiens_essai e join public.collaborateurs c using (id_collaborateur)
        where e.date_prevue between $2::date and $3::date and ${PRESENT}
          and ((c.id_collaborateur = $1 and e.statut = 'VALIDE') or (c.id_manager = $1 and c.id_collaborateur <> $1))
        order by e.date_prevue, e.creneau desc, e.id`,
      [id, debut, fin],
    ),
    db().query<{ date: string; creneau: CreneauJournee }>(
      "select date_journee::text as date, creneau from public.parcours_journees_integration where id_collaborateur = $1 and date_journee between $2::date and $3::date",
      [id, debut, fin],
    ),
  ]);
  return [
    ...journees.map((j) => ({ cle: "journee", ...j, titre: "Journée d'intégration", enAttente: false, lien: "/administration/mon-dossier?onglet=espace" })),
    ...rows.map((r) => ({
      cle: `entretien-${r.id}`,
      date: r.date,
      creneau: r.creneau,
      titre: r.moi ? TYPES_ENTRETIEN[r.type] : `${TYPES_ENTRETIEN[r.type]} : ${r.prenom} ${nomPropre(r.nom)}`,
      enAttente: r.statut === "A_VALIDER",
      lien: r.moi ? "/administration/mon-dossier?onglet=espace" : `${ENTRETIENS_EQUIPE}?entretien=${r.id}`,
    })),
  ];
}
