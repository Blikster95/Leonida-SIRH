import "server-only";
import type { PoolClient } from "pg";
import { exigerUtilisateur } from "@/core/auth/session";
import { db } from "@/core/db";
import { candidatureConservee } from "@/core/securite";
import { LIBELLES_STATUT_CANDIDATURE, type StatutCandidature } from "./types";

/*
 * Candidats retenus, lus par le module Parcours (`src/workflows/embauche.ts`) pour préparer leur fiche salarié. Lecture seule : le
 * Recrutement ne sait pas quelles candidatures ont une fiche, l'appelant le lui dit. Service RH et RH_ADMIN, comme Parcours, même
 * hors de l'équipe recrutement : ni commentaire, ni évaluation, ni document ne sont lus.
 */

export type CandidatRetenu = {
  id: number;
  prenom: string;
  nom: string;
  email: string;
  telephone: string | null;
  cooptation: boolean;
  datePrisePoste: string | null;
  /** Offre d'origine ; null pour une candidature spontanée. */
  offre: { intitule: string; codeService: string; lieu: string | null; typeContrat: string; idManager: number | null } | null;
};

async function exigerRh() {
  const u = await exigerUtilisateur();
  if (u.role !== "RH_ADMIN" && u.code_service !== "RH") throw new Error("Lecture réservée au service RH.");
}

const SELECT = `select k.id::int as id, k.prenom, k.nom, k.email, k.telephone, k.source = 'COOPTATION' as cooptation, k.date_prise_poste::text as "datePrisePoste",
    case when o.id is not null then json_build_object('intitule', o.intitule, 'codeService', o.code_service, 'lieu', o.lieu, 'typeContrat', o.type_contrat,
      'idManager', coalesce(o.id_manager, (select d.id_manager_equipe from public.recrutement_demandes d where d.id = o.id_demande))) end as offre
  from public.recrutement_candidatures k left join public.recrutement_offres o on o.id = k.id_offre`;
const RETENU = `k.statut = 'FINALISEE' and k.fusionnee_dans is null and k.anonymisee_le is null and ${candidatureConservee("k")}`;

/**
 * Candidatures « Recrutement finalisé » sans fiche salarié, prise de poste la plus proche d'abord. `converties` : candidatures déjà
 * transformées en fiche ; celle qui a repris l'une d'elles par fusion concerne la même personne, elle est donc exclue aussi.
 */
export async function lireCandidatsRetenus(converties: number[]): Promise<CandidatRetenu[]> {
  await exigerRh();
  const { rows } = await db().query<CandidatRetenu>(
    `with recursive faites (id) as (
       select unnest($1::bigint[])
       union select k.fusionnee_dans from public.recrutement_candidatures k join faites f on f.id = k.id where k.fusionnee_dans is not null)
     ${SELECT} where ${RETENU} and k.id not in (select id from faites) order by k.date_prise_poste nulls last, k.nom, k.prenom, k.id`,
    [converties],
  );
  return rows;
}

/**
 * Candidature retenue, verrouillée jusqu'à la fin de la transaction de l'appelant : ni réouverture, ni fusion, ni seconde conversion
 * ne s'intercale. `lignee` : elle-même et celles qu'elle a reprises par fusion. Null si elle n'est plus « Recrutement finalisé ».
 */
export async function verrouillerCandidatRetenu(client: PoolClient, id: number): Promise<{ candidat: CandidatRetenu; lignee: number[] } | null> {
  await exigerRh();
  // Verrou d'abord, lecture ensuite : la seconde requête voit ce qu'une transaction concurrente vient d'enregistrer.
  await client.query("select 1 from public.recrutement_candidatures where id = $1 for update", [id]);
  const { rows } = await client.query<CandidatRetenu>(`${SELECT} where k.id = $1 and ${RETENU}`, [id]);
  if (!rows[0]) return null;
  const { rows: lignee } = await client.query<{ id: number }>(
    `with recursive l (id) as (
       select $1::bigint union select k.id from public.recrutement_candidatures k join l on k.fusionnee_dans = l.id)
     select id::int as id from l`,
    [id],
  );
  return { candidat: rows[0], lignee: lignee.map((l) => l.id) };
}

/** Changement d'une candidature depuis sa conversion : refusée, ou rouverte à une étape. `actuelle` : après fusion éventuelle. */
export type CandidatureRevenue = { id: number; actuelle: number; refusee: boolean; etape: string; le: string };

/** Parmi des candidatures transformées en fiche, celles qui ne sont plus « Recrutement finalisé ». Aucune donnée personnelle. */
export async function lireCandidaturesRevenues(ids: number[]): Promise<CandidatureRevenue[]> {
  await exigerRh();
  if (!ids.length) return [];
  const { rows } = await db().query<{ id: number; actuelle: number; statut: StatutCandidature; le: string }>(
    `with recursive suite (origine, id) as (
       select x, x from unnest($1::bigint[]) x
       union select s.origine, k.fusionnee_dans from public.recrutement_candidatures k join suite s on s.id = k.id where k.fusionnee_dans is not null)
     select s.origine::int as id, k.id::int as actuelle, k.statut, (k.etape_changee_le at time zone 'Europe/Paris')::date::text as le
       from suite s join public.recrutement_candidatures k on k.id = s.id
      where k.fusionnee_dans is null and k.statut <> 'FINALISEE'`,
    [ids],
  );
  return rows.map(({ statut, ...r }) => ({ ...r, refusee: statut === "REFUSEE", etape: LIBELLES_STATUT_CANDIDATURE[statut] }));
}
