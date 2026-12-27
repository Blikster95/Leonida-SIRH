import "server-only";
import type { PoolClient } from "pg";
import { nomPropre } from "@/core/auth/identite";
import { enPoste } from "@/core/auth/session";
import { db } from "@/core/db";
import { aujourdhuiParis } from "@/core/outils";
import { salarieConserve } from "@/core/securite";
import { synchroniserSalarie } from "./contrats";
import { ajouterMois, estDate, type TypeContrat } from "./reglesContrat";

/*
 * Fin de contrat d'un salarié en poste : date écrite sur sa dernière période, puis recopiée dans la fiche centrale (`synchroniserSalarie`).
 * Appelé par le module Parcours (`src/workflows/sortie.ts`), dans SA transaction : un refus lève `RefusSortie`, qui l'annule en entier.
 * L'appelant vérifie d'abord les droits (service RH ou RH_ADMIN).
 */

export class RefusSortie extends Error {}

/** Contrats dont la date de fin est connue dès l'embauche : une rupture anticipée reste possible. « Alternance » : apprentissage et professionnalisation. */
const TERME_CONNU: readonly TypeContrat[] = ["CDD", "Alternance"];

export type SalarieSortant = {
  id: number;
  nom: string;
  poste: string;
  service: string;
  contrat: TypeContrat;
  /** Début de la dernière période de contrat : la fin ne peut pas la précéder. */
  debut: string;
  /** Terme déjà connu (CDD, alternance) : la fin saisie doit être plus tôt. */
  fin: string | null;
};
type Ligne = Omit<SalarieSortant, "nom"> & { nom: string; prenom: string; periode: number };

/**
 * Salariés arrivés, pas encore sortis, avec un contrat, et sans date de sortie, sauf CDD et alternance. `$1` : types à terme connu.
 * Un freelance sans période de contrat n'a rien à clore ici.
 */
const SELECT_SORTANTS = `
  select c.id_collaborateur as id, c.nom, c.prenom, c.intitule_poste as poste, c.code_service as service, d.id::int as periode,
         d.type_contrat as contrat, d.date_debut::text as debut, c.date_fin_contrat::text as fin
    from public.collaborateurs c
    join lateral (select p.id, p.type_contrat, p.date_debut from public.adp_periodes_contrat p
                   where p.id_collaborateur = c.id_collaborateur order by p.date_debut desc, p.id desc limit 1) d on true
   where ${enPoste("c")} and ${salarieConserve("c")} and (c.date_fin_contrat is null or d.type_contrat = any($1::text[]))`;

const presenter = ({ nom, prenom, id, poste, service, contrat, debut, fin }: Ligne): SalarieSortant => ({
  id, nom: `${prenom} ${nomPropre(nom)}`, poste, service, contrat, debut, fin,
});

/** Salariés dont le contrat peut recevoir une fin. */
export async function listerSalariesSortants(): Promise<SalarieSortant[]> {
  const { rows } = await db().query<Ligne>(`${SELECT_SORTANTS} order by c.nom, c.prenom, c.id_collaborateur`, [TERME_CONNU]);
  return rows.map(presenter);
}

/** Date de fin saisie : bornée (année mal tapée), jamais avant le contrat, ni après le terme déjà connu. */
function controlerFin(s: Ligne, date: string) {
  const jour = aujourdhuiParis();
  if (!estDate(date)) throw new RefusSortie("La date de fin de contrat est obligatoire.");
  if (date < ajouterMois(jour, -12) || date > ajouterMois(jour, 24)) {
    throw new RefusSortie("La date de fin doit être comprise entre un an avant et deux ans après aujourd'hui : vérifiez l'année.");
  }
  if (date < s.debut) {
    throw new RefusSortie(
      `La dernière période de contrat commence le ${s.debut.split("-").reverse().join("/")}, après cette date : corrigez ou supprimez d'abord cette période dans les contrats.`,
    );
  }
  if (s.fin && date >= s.fin) {
    throw new RefusSortie(`Ce contrat se termine déjà le ${s.fin.split("-").reverse().join("/")} : la rupture anticipée doit être plus tôt.`);
  }
}

/** Contrôle à blanc, pour l'import en masse : motif du refus d'`enregistrerFinContrat` pour une date, ou null si elle serait acceptée. */
export async function controlerFinsContrat(client: Pick<PoolClient, "query">, ids: number[]): Promise<(id: number, date: string) => string | null> {
  const { rows } = await client.query<Ligne>(`${SELECT_SORTANTS} and c.id_collaborateur = any($2::int[])`, [TERME_CONNU, ids]);
  const parId = new Map(rows.map((r) => [r.id, r]));
  return (id, date) => {
    const s = parId.get(id);
    if (!s) return "Ce salarié n'est pas encore arrivé, ou n'a pas de contrat enregistré (freelance) : aucune sortie à enregistrer.";
    try {
      controlerFin(s, date);
      return null;
    } catch (e) {
      if (e instanceof RefusSortie) return e.message;
      throw e;
    }
  };
}

/** Écrit la date de fin sur la dernière période et dans la fiche centrale. Renvoie l'ancienne date, à rétablir en cas d'annulation. */
export async function enregistrerFinContrat(
  client: PoolClient,
  id: number,
  date: string,
): Promise<{ periode: number; contrat: TypeContrat; ancienne: string | null; nom: string }> {
  // Verrou d'abord : la condition est relue une fois la fiche tenue, donc après un éventuel double envoi.
  await client.query("select 1 from public.collaborateurs where id_collaborateur = $1 for update", [id]);
  const { rows } = await client.query<Ligne>(`${SELECT_SORTANTS} and c.id_collaborateur = $2`, [TERME_CONNU, id]);
  const s = rows[0];
  if (!s) throw new RefusSortie("Ce salarié ne peut pas être sélectionné : il est déjà sorti, a déjà une date de sortie, ou n'a pas de contrat. Rechargez la page.");
  controlerFin(s, date);
  await client.query("update public.adp_periodes_contrat set date_fin = $2::date, modifie_le = now() where id = $1", [s.periode, date]);
  await synchroniserSalarie(client, id, null);
  return { periode: s.periode, contrat: s.contrat, ancienne: s.fin, nom: presenter(s).nom };
}

export type FinDeContrat = {
  /** Dernière période du même contrat, avenants compris. */
  derniere: number;
  fin: string | null;
  /** Un nouveau contrat (pas un avenant) a commencé après : retour d'un ancien salarié ou renouvellement. */
  suivi: boolean;
};

/** Fin en vigueur des contrats qui contiennent ces périodes, avenants ultérieurs compris. Période supprimée : absente du résultat. */
export async function lireFinsContrat(periodes: number[], client: Pick<PoolClient, "query"> = db()): Promise<Map<number, FinDeContrat>> {
  if (!periodes.length) return new Map();
  const { rows } = await client.query<FinDeContrat & { periode: number }>(
    `select p.id::int as periode, f.id::int as derniere, f.date_fin::text as fin, n.id is not null as suivi
       from public.adp_periodes_contrat p
       left join lateral (select x.id, x.date_debut from public.adp_periodes_contrat x
                           where x.id_collaborateur = p.id_collaborateur and x.avenant_motif is null and (x.date_debut, x.id) > (p.date_debut, p.id)
                           order by x.date_debut, x.id limit 1) n on true
       join lateral (select x.id, x.date_fin from public.adp_periodes_contrat x
                      where x.id_collaborateur = p.id_collaborateur and (x.date_debut, x.id) >= (p.date_debut, p.id)
                        and (n.id is null or (x.date_debut, x.id) < (n.date_debut, n.id))
                      order by x.date_debut desc, x.id desc limit 1) f on true
      where p.id = any($1::int[])`,
    [periodes],
  );
  return new Map(rows.map(({ periode, ...r }) => [periode, r]));
}

/**
 * Annule une fin de contrat : rétablit `ancienne` (ou aucune date) sur le contrat et dans la fiche centrale. Refusé si le salarié est
 * déjà sorti ou si un nouveau contrat a été ajouté. Date déjà retirée dans les contrats : elle n'est pas remise.
 */
export async function annulerFinContrat(client: PoolClient, id: number, periode: number | null, ancienne: string | null): Promise<{ fin: string | null }> {
  await client.query("select 1 from public.collaborateurs where id_collaborateur = $1 for update", [id]);
  const f = periode === null ? undefined : (await lireFinsContrat([periode], client)).get(periode);
  if (!f) throw new RefusSortie("La période de contrat de cette sortie a été supprimée : corrigez la date de fin dans les contrats.");
  if (f.fin && f.fin < aujourdhuiParis()) throw new RefusSortie("Ce salarié est déjà sorti : la sortie ne peut plus être annulée.");
  if (f.suivi) throw new RefusSortie("Un nouveau contrat a été ajouté après cette sortie : corrigez les dates dans les contrats.");
  if (!f.fin) return { fin: null };
  const { rowCount } = await client.query(
    "update public.adp_periodes_contrat set date_fin = $2::date, modifie_le = now() where id = $1 and ($2::date is null or $2::date >= date_debut)",
    [f.derniere, ancienne],
  );
  if (!rowCount) throw new RefusSortie("L'ancienne date de fin précède la dernière période de contrat : corrigez les dates dans les contrats.");
  await synchroniserSalarie(client, id, null);
  return { fin: ancienne };
}
