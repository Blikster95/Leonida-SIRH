import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import type { EtatAction } from "./types";

/** Refus attendu (règle de gestion) : son message est montré tel quel. */
export class RefusMetier extends Error {}

export const echec = (erreur: string): { ok: false; erreur: string } => ({ ok: false, erreur });

/** Exécute `travail` dans une transaction ; toute erreur inattendue est journalisée et renvoyée proprement. */
export async function transaction<T>(travail: (c: PoolClient) => Promise<T>): Promise<T | { ok: false; erreur: string }> {
  const client = await db().connect();
  try {
    await client.query("begin");
    const r = await travail(client);
    await client.query("commit");
    return r;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    if (e instanceof RefusMetier) return echec(e.message);
    console.error("Action Recrutement impossible :", e instanceof Error ? e.message : e);
    return echec("L’opération n’a pas pu être enregistrée. Réessayez dans un instant.");
  } finally {
    client.release();
  }
}

/** Prochaine référence « PREFIXE-AAAA-NNN » (verrou transactionnel : pas de doublon en cas d'envois simultanés). */
export async function prochaineReference(c: PoolClient, prefixe: "DEM" | "OFF", table: "recrutement_demandes" | "recrutement_offres"): Promise<string> {
  const annee = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric" }).format(new Date());
  await c.query("select pg_advisory_xact_lock(hashtext($1))", [`recrutement-ref-${prefixe}`]);
  const { rows } = await c.query<{ n: number }>(
    `select coalesce(max(substring(reference from '(\\d+)$')::int), 0) + 1 as n from public.${table} where reference like $1`,
    [`${prefixe}-${annee}-%`],
  );
  return `${prefixe}-${annee}-${String(rows[0].n).padStart(3, "0")}`;
}

export const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();
export const lireId = (v: unknown) => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};
export const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;
export type Resultat = EtatAction;
