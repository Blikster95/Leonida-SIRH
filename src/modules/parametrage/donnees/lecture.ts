import "server-only";
import { db } from "@/core/db";
import { SQL_HORAIRE, type HoraireCycle } from "./horaires";
import type { CycleTravail, Entreprise } from "./types";
import type { DonneesAdp, Element } from "./typesAdp";

/** Fiche d'identité de l'entreprise (ligne unique id = 1), ou `null` si la migration 0034 n'a pas été appliquée. */
export async function lireEntreprise(): Promise<Entreprise | null> {
  const { rows } = await db().query<Entreprise>(
    `select raison_sociale as "raisonSociale", forme_juridique as "formeJuridique", secteur_activite as "secteurActivite",
            code_naf as "codeNaf", convention_collective as "conventionCollective", siren, siret,
            adresse_siege as "adresseSiege", code_postal as "codePostal", ville, effectif_cible_pme as "effectifCiblePme"
       from public.parametrage_entreprise
      where id = 1`,
  );
  return rows[0] ?? null;
}

/** Cycles de travail avec leur horaire collectif ou leur forfait annuel, actifs d'abord. */
export async function lireCycles(): Promise<CycleTravail[]> {
  const { rows } = await db().query<HoraireCycle & {
    id: number;
    code: string;
    libelle: string;
    heures: string;
    rtt: string;
    forfait: boolean;
    actif: boolean;
  }>(
    `select g.id, g.code, g.libelle, g.heures_hebdo as heures, g.rtt_annuels as rtt, g.est_forfait_jours as forfait, g.actif, ${SQL_HORAIRE}
       from public.gta_cycles_travail g
      order by g.actif desc, g.est_forfait_jours, g.heures_hebdo, g.libelle`,
  );
  return rows.map(({ heures, rtt, forfait, ...l }) => ({
    ...l,
    heuresHebdo: Number(heures),
    rttAnnuels: Number(rtt),
    forfaitJours: forfait,
  }));
}

/**
 * Référentiels de l'Administration du personnel (migration 0035), chacun avec son nombre d'utilisations
 * sur les fiches. `null` si la migration n'a pas encore été appliquée.
 */
export async function lireDonneesAdp(): Promise<DonneesAdp | null> {
  const { rows: migree } = await db().query<{ ok: boolean }>(
    "select to_regclass('public.param_adp_motifs_protection') is not null as ok",
  );
  if (!migree[0]?.ok) return null;
  const q = async (sql: string) => (await db().query<Element & { utilisations: string | number }>(sql)).rows.map((r) => ({ ...r, utilisations: Number(r.utilisations) }));
  const [services, postes, sites, documents, tickets, mutuelle, prevoyance, motifs] = await Promise.all([
    q(`select s.code as cle, s.code, s.libelle, s.actif,
              (select count(*) from public.collaborateurs c where c.code_service = s.code) as utilisations
         from public.param_adp_services s order by s.actif desc, s.ordre, s.libelle`),
    q(`select p.id::text as cle, p.intitule as libelle, p.code_service as "codeService", p.actif,
              (select count(*) from public.adp_periodes_contrat c where c.code_service = p.code_service and c.intitule_poste = p.intitule) as utilisations
         from public.adp_postes p order by p.actif desc, p.code_service, p.intitule`),
    q(`select s.id::text as cle, s.libelle, s.adresse, s.actif,
              (select count(*) from public.adp_periodes_contrat c where c.lieu_travail = s.libelle) as utilisations
         from public.param_adp_sites s order by s.actif desc, s.libelle`),
    q(`select t.code as cle, t.code, t.libelle, t.obligatoire, t.actif,
              (select count(*) from public.adp_documents d where d.categorie = t.code) as utilisations
         from public.param_adp_types_documents t order by t.actif desc, t.ordre, t.libelle`),
    q(`select t.code as cle, t.code, t.libelle, t.actif,
              (select count(*) from public.adp_tickets d where d.categorie = t.code) as utilisations
         from public.param_adp_categories_tickets t order by t.actif desc, t.ordre, t.libelle`),
    q(`select r.code as cle, r.code, r.libelle, r.avec_option as "avecOption", r.avec_famille as "avecFamille", r.actif,
              (select count(*) from public.adp_protection_periodes p where p.contrat_mutuelle = r.code) as utilisations
         from public.param_adp_regimes_mutuelle r order by r.actif desc, r.ordre, r.libelle`),
    q(`select r.code as cle, r.code, r.libelle, r.actif,
              (select count(*) from public.adp_protection_periodes p where p.formule_prevoyance = r.code) as utilisations
         from public.param_adp_regimes_prevoyance r order by r.actif desc, r.ordre, r.libelle`),
    q(`select m.code as cle, m.code, m.type, m.libelle, m.actif,
              (select count(*) from public.adp_protection_periodes p where p.motif_dispense = m.code) as utilisations
         from public.param_adp_motifs_protection m order by m.actif desc, m.type, m.ordre, m.libelle`),
  ]);
  return { services, postes, sites, documents, tickets, mutuelle, prevoyance, motifs };
}
