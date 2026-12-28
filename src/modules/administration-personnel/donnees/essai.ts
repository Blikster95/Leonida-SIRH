import "server-only";
import type { PoolClient } from "pg";
import { nomPropre } from "@/core/auth/identite";
import { PRESENT } from "@/core/auth/session";
import { db } from "@/core/db";
import { aujourdhuiParis } from "@/core/outils";
import { salarieConserve } from "@/core/securite";
import { lireReport } from "./finEssai";
import { estDate, finEssaiRenouvelee, type Categorie, type Report, type TypeContrat } from "./reglesContrat";

/*
 * Période d'essai du contrat en vigueur (ou du premier contrat d'un futur salarié) : lecture et renouvellement.
 * Appelé par le module Parcours (`src/workflows/integration.ts`), dans SA transaction pour l'écriture : un refus lève `RefusEssai`, qui
 * l'annule en entier. L'appelant vérifie d'abord les droits.
 */

export class RefusEssai extends Error {}

export type Essai = {
  id: number;
  nom: string;
  poste: string;
  service: string;
  contrat: TypeContrat;
  /** Début du contrat, avenants compris. */
  debut: string;
  /** Fin d'essai en vigueur : date manuelle du contrat, sinon date calculée ; null si aucun essai n'est connu. */
  fin: string | null;
  /** Plus tardive fin possible après renouvellement ; null hors CDI ou si l'essai a déjà atteint sa durée maximale. */
  finMax: string | null;
  /** Date de sortie déjà enregistrée (terme compris pour un CDD ou une alternance), sinon null. */
  sortie: string | null;
  manager: { id: number; nom: string } | null;
  /** RH et RRH référents du contrat. */
  referents: number[];
};

type Ligne = {
  id: number; nom: string; prenom: string; poste: string; service: string; contrat: TypeContrat; debut: string; fin: string | null;
  categorie: Categorie; conserve: boolean; prevue: string | null; sortie: string | null; periode: number;
  id_manager: number | null; m_nom: string | null; m_prenom: string | null; rh: number | null; rrh: number | null;
};

/** Salariés présents ou à venir. `$1` : matricules, ou null pour tous. Même période en vigueur que `synchroniserSalarie`. */
const SELECT = `
  select c.id_collaborateur as id, c.nom, c.prenom, c.intitule_poste as poste, c.code_service as service, p.type_contrat as contrat, d.debut::text,
         coalesce(p.essai_fin_manuelle, p.essai_fin_prevue)::text as fin, p.categorie, p.essai_conserve as conserve, p.essai_fin_prevue::text as prevue,
         c.date_fin_contrat::text as sortie, p.id::int as periode, c.id_manager, m.nom as m_nom, m.prenom as m_prenom,
         p.rh_referent_id as rh, p.rrh_referent_id as rrh
    from public.collaborateurs c
    join lateral (select x.* from public.adp_periodes_contrat x, (select (now() at time zone 'Europe/Paris')::date as jour) j
                   where x.id_collaborateur = c.id_collaborateur
                   order by (x.date_debut <= j.jour) desc, case when x.date_debut <= j.jour then x.date_debut end desc nulls last, x.date_debut, x.id desc
                   limit 1) p on true
    join lateral (select coalesce(max(x.date_debut), p.date_debut) as debut from public.adp_periodes_contrat x
                   where x.id_collaborateur = c.id_collaborateur and x.avenant_motif is null and x.date_debut <= p.date_debut) d on true
    left join public.collaborateurs m on m.id_collaborateur = c.id_manager
   where ${PRESENT} and ${salarieConserve("c")} and ($1::int[] is null or c.id_collaborateur = any($1::int[]))`;

function finMaximale(l: Ligne, reporter: Report): string | null {
  if (l.contrat !== "CDI" || !l.fin) return null;
  const max = finEssaiRenouvelee({ type_contrat: l.contrat, date_debut: l.debut, date_fin: "", categorie: l.categorie, essai_conserve: l.conserve, essai_fin_prevue: l.prevue ?? "" }, reporter);
  return max && max > l.fin ? max : null;
}

const presenter = (l: Ligne, reporter: Report): Essai => ({
  id: l.id,
  nom: `${l.prenom} ${nomPropre(l.nom)}`,
  poste: l.poste,
  service: l.service,
  contrat: l.contrat,
  debut: l.debut,
  fin: l.fin,
  finMax: finMaximale(l, reporter),
  sortie: l.sortie,
  manager: l.id_manager && l.m_nom && l.m_prenom ? { id: l.id_manager, nom: `${l.m_prenom} ${nomPropre(l.m_nom)}` } : null,
  referents: [...new Set([l.rh, l.rrh].filter((x): x is number => x !== null && x !== l.id))],
});

/** Périodes d'essai des salariés présents ou à venir, par nom ; un freelance sans contrat n'y figure pas. */
export async function lireEssais(ids: number[] | null = null, client: Pick<PoolClient, "query"> = db()): Promise<Essai[]> {
  const { rows } = await client.query<Ligne>(`${SELECT} order by c.nom, c.prenom, c.id_collaborateur`, [ids]);
  const reporter = await lireReport();
  return rows.map((l) => presenter(l, reporter));
}

/**
 * Renouvelle la période d'essai en cours d'un CDI : la nouvelle fin, reportée au jour ouvré suivant si besoin (`fin`), est écrite dans le
 * contrat et dans ses avenants déjà prévus.
 */
export async function renouvelerFinEssai(client: PoolClient, id: number, nouvelle: string): Promise<{ debut: string; ancienne: string; fin: string; nom: string }> {
  await client.query("select 1 from public.collaborateurs where id_collaborateur = $1 for update", [id]);
  const { rows } = await client.query<Ligne>(SELECT, [[id]]);
  const l = rows[0];
  const jour = aujourdhuiParis();
  if (!l) throw new RefusEssai("Salarié introuvable, déjà sorti ou sans contrat : rechargez la page.");
  if (l.contrat !== "CDI") throw new RefusEssai(`Seul un CDI permet de renouveler la période d'essai (contrat actuel : ${l.contrat}).`);
  if (!l.fin || l.debut > jour || l.fin < jour) throw new RefusEssai("Aucune période d'essai n'est en cours pour ce salarié.");
  if (l.sortie) throw new RefusEssai("Une date de sortie est déjà enregistrée pour ce salarié : la période d'essai ne peut plus être renouvelée.");
  const reporter = await lireReport(client);
  const max = finMaximale(l, reporter);
  if (!max) throw new RefusEssai("La période d'essai a déjà atteint sa durée maximale : elle ne peut être renouvelée qu'une fois.");
  if (!estDate(nouvelle) || nouvelle <= l.fin || nouvelle > max) {
    const fr = (d: string) => d.split("-").reverse().join("/");
    throw new RefusEssai(`La nouvelle fin doit suivre le ${fr(l.fin)} et ne pas dépasser le ${fr(max)}.`);
  }
  const fin = reporter(nouvelle);
  await client.query(
    `update public.adp_periodes_contrat p set essai_fin_manuelle = $3::date, essai_renouvelable = true, modifie_le = now()
      where p.id_collaborateur = $1
        and (p.id = $2 or (p.avenant_motif is not null and p.type_contrat = 'CDI'
                           and p.date_debut >= (select x.date_debut from public.adp_periodes_contrat x where x.id = $2)))`,
    [id, l.periode, fin],
  );
  return { debut: l.debut, ancienne: l.fin, fin, nom: presenter(l, reporter).nom };
}
