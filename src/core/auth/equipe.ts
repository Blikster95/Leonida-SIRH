import "server-only";
import { cache } from "react";
import { db } from "@/core/db";
import { EN_POSTE, type Utilisateur } from "./session";

/** Au moins un subordonné direct en poste (`id_manager`), relu en base une fois par requête. */
export const aUneEquipe = cache(async (id: number): Promise<boolean> => {
  const { rowCount } = await db().query(`select 1 from public.collaborateurs c where c.id_manager = $1 and ${EN_POSTE} limit 1`, [id]);
  return (rowCount ?? 0) > 0;
});

/**
 * Manager d'une équipe : profil MANAGER et au moins un subordonné direct en poste. Règle unique d'ouverture de la Vue globale aux
 * managers (menu, recherche, page, exports, lien depuis la GTA), toujours limitée à leur équipe directe.
 */
export const estManagerEquipe = async (u: Pick<Utilisateur, "id" | "role">): Promise<boolean> => u.role === "MANAGER" && (await aUneEquipe(u.id));
