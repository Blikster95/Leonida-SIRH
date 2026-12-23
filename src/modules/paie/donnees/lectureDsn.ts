import "server-only";
import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { aujourdhuiParis } from "@/core/outils";
import { exigerRhAdmin } from "./droits";
import {
  construireDsn,
  controlerDsn,
  type Controle,
  type EnteteDsn,
  type FichierDsn,
  type IndividuDsn,
  type ParametresDsn,
  type StatutControle,
  type TypeDeclaration,
} from "./dsn";
import { lireEntreprise } from "./lecture";
import { bornesMois, type PeriodePaie } from "./types";

type Requeteur = Pick<PoolClient, "query">;

/**
 * Contenu de `paie_dsn_exports.controles_json`. L'en-tête et l'empreinte permettent de régénérer le fichier à l'identique ;
 * aucun nom ni montant de salarié n'y est recopié, pour que l'effacement RGPD d'un salarié reste complet.
 */
export type SuiviDsn = { version: 1; mention: string; controles: Controle[]; entete: EnteteDsn; empreinte: string };

export const empreinteDe = (contenu: string) => createHash("sha256").update(contenu, "utf8").digest("hex");

/**
 * Bulletins de la période, avec les seules données utiles au fichier. Du NIR, seule la présence est lue.
 * Le rôle RH_ADMIN est vérifié par l'appelant, avant toute transaction.
 */
export async function lireIndividus(periode: PeriodePaie, q: Requeteur = db()): Promise<IndividuDsn[]> {
  const { debut, fin } = bornesMois(periode);
  const base = (code: string) =>
    `case when jsonb_typeof(b.detail_json #> '{bases_dsn,base_${code}}') = 'number' then (b.detail_json #>> '{bases_dsn,base_${code}}')::float8 end as "base${code}"`;
  const { rows } = await q.query<IndividuDsn>(
    `select c.id_collaborateur as matricule, c.nom, c.prenom, c.date_naissance::text as naissance, c.date_embauche::text as embauche,
            b.detail_json #>> '{contrat,type}' as contrat,
            (c.date_embauche <= $3::date and (c.date_fin_contrat is null or c.date_fin_contrat >= $2::date)
             and (exists (select 1 from public.adp_periodes_contrat x where x.id_collaborateur = c.id_collaborateur
                            and x.date_debut <= $3::date and (x.date_fin is null or x.date_fin >= $2::date))
                  or not exists (select 1 from public.adp_periodes_contrat x where x.id_collaborateur = c.id_collaborateur))) as "contratActif",
            exists (select 1 from public.adp_dossiers_personnels d
                     where d.id_collaborateur = c.id_collaborateur and d.numero_secu is not null) as "nirRenseigne",
            b.brut_total::float8 as brut, b.net_a_payer::float8 as net,
            (b.cotisations_salariales + b.cotisations_patronales)::float8 as cotisations,
            ${["02", "03", "31"].map(base).join(", ")}
       from public.paie_bulletins b
       join public.paie_periodes p on p.id = b.id_periode and p.statut = 'VALIDEE'
       join public.collaborateurs c on c.id_collaborateur = b.id_collaborateur
      where b.id_periode = $1
      order by c.id_collaborateur, b.id`,
    [periode.id, debut, fin],
  );
  return rows;
}

/** Réglages DSN en vigueur, et non ceux figés avec la période : un contact oublié peut être complété après la validation. */
async function lireParametresDsn(q: Requeteur): Promise<{ parametres: ParametresDsn; jourEcheance: number } | null> {
  const { rows } = await q.query<{ parametres: ParametresDsn; jourEcheance: number }>(
    `select json_build_object('codeUrssaf', dsn_code_urssaf, 'ctpDeplafonne', dsn_ctp_deplafonne, 'ctpPlafonne', dsn_ctp_plafonne,
                              'codeIdcc', code_idcc, 'contactNom', dsn_contact_nom, 'contactEmail', dsn_contact_email,
                              'contactTelephone', dsn_contact_telephone) as parametres,
            dsn_jour_echeance as "jourEcheance"
       from public.paie_parametres where id = 1`,
  );
  return rows[0] ?? null;
}

export type DsnPreparee = { entete: EnteteDsn; individus: IndividuDsn[]; fichier: FichierDsn; controles: Controle[] };

/** Prépare la DSN d'une période validée pour chaque type demandé, sans rien écrire. Rôle vérifié par l'appelant. */
export async function preparerDsn(periode: PeriodePaie, types: readonly TypeDeclaration[], q: Requeteur = db()) {
  const entreprise = await lireEntreprise(q);
  const reglages = await lireParametresDsn(q);
  const individus = await lireIndividus(periode, q);
  const { rows } = await q.query<{ nombre: number; dernier: string | null }>(
    `select count(*)::int as nombre, (array_agg(nom_fichier order by id desc) filter (where statut = 'GENERE'))[1] as dernier
       from public.paie_dsn_exports where id_periode = $1`,
    [periode.id],
  );
  const { nombre, dernier } = rows[0];
  const declarations = types.map((type): DsnPreparee => {
    const entete: EnteteDsn = {
      type,
      ordre: nombre + 1,
      remplace: type === "ANNULE_REMPLACE" ? dernier : null,
      constitueLe: aujourdhuiParis(),
      entreprise,
      parametres: reglages?.parametres ?? null,
    };
    const fichier = construireDsn(periode, entete, individus);
    return { entete, individus, fichier, controles: controlerDsn(entete, individus, fichier, dernier !== null) };
  });
  return { declarations, jourEcheance: reglages?.jourEcheance ?? null };
}

export type ExportDsn = {
  id: number;
  creeLe: string;
  annee: number;
  mois: number;
  type: TypeDeclaration;
  mode: string;
  statut: "GENERE" | "ERREUR";
  nomFichier: string;
  nbIndividus: number;
  nbRubriques: number;
  totalBrut: number;
  totalCotisations: number;
  controles: Controle[];
};
export const MAX_EXPORTS = 100;

/** Exports enregistrés, du plus récent au plus ancien. Réservé aux RH / Admin. */
export async function lireExportsDsn(): Promise<{ exports: ExportDsn[]; tronque: boolean }> {
  await exigerRhAdmin();
  const { rows } = await db().query<ExportDsn>(
    `select e.id, to_char(e.created_at at time zone 'Europe/Paris', 'DD/MM/YYYY HH24:MI') as "creeLe", p.annee, p.mois,
            e.type_declaration as type, e.mode_envoi as mode, e.statut, e.nom_fichier as "nomFichier", e.nb_individus as "nbIndividus",
            e.nb_rubriques as "nbRubriques", e.total_brut::float8 as "totalBrut", e.total_cotisations::float8 as "totalCotisations",
            coalesce(e.controles_json -> 'controles', '[]'::jsonb) as controles
       from public.paie_dsn_exports e
       join public.paie_periodes p on p.id = e.id_periode
      order by e.id desc
      limit ${MAX_EXPORTS + 1}`,
  );
  return { exports: rows.slice(0, MAX_EXPORTS), tronque: rows.length > MAX_EXPORTS };
}

export const compter = (controles: Controle[], statut: StatutControle) => controles.filter((c) => c.statut === statut).length;
