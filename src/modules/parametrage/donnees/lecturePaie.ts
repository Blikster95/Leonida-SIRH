import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { CHAMPS_PAIE, type PalierAnciennete, type ParametresPaie } from "./typesPaie";

/** Colonnes tirées de la liste fermée `CHAMPS_PAIE`, jamais du navigateur. */
const COLONNES = CHAMPS_PAIE.map((c) => c.colonne).join(", ");

/** Réglages de la paie (ligne unique id = 1), `null` si elle est absente. Avec `client` : lus sous verrou dans sa transaction. */
export async function lireLigneParametresPaie(client?: Pick<PoolClient, "query">): Promise<ParametresPaie | null> {
  const { rows } = await (client ?? db()).query<Record<string, string | number | null> & { paliers: PalierAnciennete[] }>(
    `select ${COLONNES}, paliers_anciennete_json as paliers from public.paie_parametres where id = 1${client ? " for update" : ""}`,
  );
  if (!rows[0]) return null;
  const { paliers, ...ligne } = rows[0];
  // `numeric` arrive en texte : converti pour l'affichage et la comparaison.
  const valeurs = Object.fromEntries(CHAMPS_PAIE.map((c) => [c.colonne, c.type === "nombre" ? Number(ligne[c.colonne]) : ligne[c.colonne]]));
  return { valeurs, paliers };
}

/** Réglages de la paie, ou `null` si la migration 0054 n'a pas été appliquée. */
export async function lireParametresPaie(): Promise<ParametresPaie | null> {
  const { rows } = await db().query<{ ok: boolean }>("select to_regclass('public.paie_parametres') is not null as ok");
  return rows[0]?.ok ? lireLigneParametresPaie() : null;
}
