import "server-only";
import { db } from "@/core/db";
import type { CycleTravail, Entreprise } from "./types";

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

/** Cycles de travail, actifs d'abord. */
export async function lireCycles(): Promise<CycleTravail[]> {
  const { rows } = await db().query<{
    id: number;
    code: string;
    libelle: string;
    heures: string;
    rtt: string;
    forfait: boolean;
    actif: boolean;
  }>(
    `select id, code, libelle, heures_hebdo as heures, rtt_annuels as rtt, est_forfait_jours as forfait, actif
       from public.gta_cycles_travail
      order by actif desc, est_forfait_jours, heures_hebdo, libelle`,
  );
  return rows.map((l) => ({
    id: l.id,
    code: l.code,
    libelle: l.libelle,
    heuresHebdo: Number(l.heures),
    rttAnnuels: Number(l.rtt),
    forfaitJours: l.forfait,
    actif: l.actif,
  }));
}
