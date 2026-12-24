"use server";

import { revalidatePath } from "next/cache";
import { exigerUtilisateur } from "@/core/auth/session";
import { db } from "@/core/db";
import { salarieConserve } from "@/core/securite";
import { analyserId, lireSalaire } from "./collaborateurs";

/** Appelable directement par n'importe qui : les droits sont vérifiés dans lireSalaire. */
export async function revelerSalaire(id: unknown): Promise<number | null> {
  const valide = analyserId(String(id));
  return valide === null ? null : lireSalaire(valide);
}

export type EtatCycle = { ok?: string; erreur?: string } | null;

/**
 * Modifie le cycle de travail d'un salarié (RH_ADMIN uniquement, vérifié côté serveur).
 * Le code doit exister et être actif dans gta_cycles_travail ; la clé étrangère le garantit aussi en base.
 */
export async function modifierCycle(_: EtatCycle, donnees: FormData): Promise<EtatCycle> {
  const u = await exigerUtilisateur();
  if (u.role !== "RH_ADMIN") return { erreur: "Seul un administrateur RH peut modifier le cycle de travail." };
  const id = analyserId(String(donnees.get("id") ?? ""));
  const code = String(donnees.get("cycle") ?? "").trim();
  if (id === null || !/^[A-Z0-9_]{2,30}$/.test(code)) return { erreur: "Cycle de travail invalide." };

  const { rowCount } = await db().query(
    `update public.collaborateurs c
        set cycle_travail = g.code, updated_at = now()
       from public.gta_cycles_travail g
      where c.id_collaborateur = $1 and ${salarieConserve("c")} and g.code = $2 and (g.actif or g.code = c.cycle_travail)`,
    [id, code],
  );
  if (!rowCount) return { erreur: "Ce cycle n'est pas disponible ou le salarié n'existe plus." };
  revalidatePath("/administration", "layout");
  return { ok: "Cycle de travail enregistré." };
}
