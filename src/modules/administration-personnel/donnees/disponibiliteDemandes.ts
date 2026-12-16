import "server-only";
import { db } from "@/core/db";

let presente = false;
/**
 * La table des demandes existe (migration 0037 appliquée) ? Tant qu'elle manque, les écrans restent utilisables
 * sans les demandes. Seul le résultat positif est mémorisé (une fois créée, la table ne disparaît pas).
 */
export async function demandesDisponibles(): Promise<boolean> {
  if (presente) return true;
  const { rows } = await db().query<{ ok: boolean }>("select to_regclass('public.adp_demandes_documents') is not null as ok");
  presente = rows[0]?.ok ?? false;
  return presente;
}
