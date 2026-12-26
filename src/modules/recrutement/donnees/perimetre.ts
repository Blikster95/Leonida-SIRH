import "server-only";
import { cache } from "react";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { EN_POSTE } from "@/core/auth/session";

/*
 * Périmètre hiérarchique d'un manager (EB § 6, L2-B07) : lui-même et tous les salariés rattachés, directement
 * ou indirectement, via `collaborateurs.id_manager`. Calculé en base à chaque requête (jamais fourni par le
 * navigateur). Le `union` (et non `union all`) protège des boucles de la donnée (salarié rattaché à lui-même).
 */

const SOUS_ARBRE = `with recursive arbre(id) as (
    select $1::int
    union
    select c.id_collaborateur from public.collaborateurs c join arbre a on c.id_manager = a.id
     where c.id_collaborateur <> c.id_manager
  )`;

/** Identifiants du périmètre (le manager compris). */
export const lirePerimetre = cache(async (idManager: number): Promise<number[]> => {
  const { rows } = await db().query<{ id: number }>(`${SOUS_ARBRE} select id from arbre`, [idManager]);
  return rows.map((r) => r.id);
});

/** Est manager toute personne ayant au moins un collaborateur en poste rattaché (ou le profil MANAGER). */
export const estManager = cache(async (id: number, profil: string): Promise<boolean> => {
  if (profil === "MANAGER") return true;
  const { rows } = await db().query<{ ok: boolean }>(
    `select exists (select 1 from public.collaborateurs c where c.id_manager = $1 and c.id_collaborateur <> $1 and ${EN_POSTE}) as ok`,
    [id],
  );
  return rows[0]?.ok ?? false;
});

/**
 * Équipes qu'un manager peut désigner dans une demande : lui-même et les managers en poste de son périmètre,
 * avec leur service. Pour le profil recrutement (`tous`), tous les managers en poste.
 */
export async function lireEquipesDemande(idManager: number, tous: boolean): Promise<{ id: number; nom: string; codeService: string }[]> {
  const { rows } = await db().query<{ id: number; prenom: string; nom: string; codeService: string }>(
    `${SOUS_ARBRE}
     select c.id_collaborateur as id, c.prenom, c.nom, c.code_service as "codeService"
       from public.collaborateurs c
      where ${EN_POSTE}
        and ($2::boolean or c.id_collaborateur in (select id from arbre))
        and (c.id_collaborateur = $1 or c.profil_acces = 'MANAGER'
             or exists (select 1 from public.collaborateurs s where s.id_manager = c.id_collaborateur and s.id_collaborateur <> c.id_collaborateur))
      order by (c.id_collaborateur = $1) desc, c.code_service, c.nom`,
    [idManager, tous],
  );
  return rows.map((r) => ({ id: r.id, nom: `${r.prenom} ${nomPropre(r.nom)}`, codeService: r.codeService }));
}
