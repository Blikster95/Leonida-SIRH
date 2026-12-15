"use server";

import { db } from "@/core/db";
import { exigerUtilisateur } from "@/core/auth/session";
import { eligibilite, favorisParDefaut } from "./eligibilite";
import { lireProfilEligibilite } from "./lecture";
import { TYPES_DEMANDE, type TypeDemande } from "./types";
import { aujourdhuiParis } from "@/core/outils";

/*
 * Motifs favoris du collaborateur connecté (`public.gta_favoris`). Sans ligne : favoris par défaut.
 * Les codes inconnus (motif retiré depuis) sont ignorés à la lecture.
 */

const valides = (types: readonly string[]) => types.filter((t): t is TypeDemande => (TYPES_DEMANDE as readonly string[]).includes(t));

/** Épingle le motif s'il ne l'est pas, sinon le désépingle. Renvoie la nouvelle liste. */
export async function basculerFavori(type: TypeDemande): Promise<TypeDemande[]> {
  const u = await exigerUtilisateur();
  if (!TYPES_DEMANDE.includes(type)) throw new Error("Motif inconnu");
  const client = await db().connect();
  try {
    await client.query("begin");
    const profil = await lireProfilEligibilite(u.id, client);
    if (!profil) throw new Error("Salarié introuvable dans la table centrale");
    // Verrou : deux clics rapprochés ne s'écrasent pas.
    const { rows } = await client.query<{ types: string[] }>(
      "select types from public.gta_favoris where id_collaborateur = $1 for update",
      [u.id],
    );
    const actuels = rows[0] ? valides(rows[0].types) : favorisParDefaut(profil);
    // Désépingler reste toujours possible ; épingler un motif non éligible pour ce profil, jamais.
    if (!actuels.includes(type) && eligibilite(type, profil, aujourdhuiParis()).etat !== "ACTIF") {
      await client.query("rollback");
      return actuels;
    }
    const nouveaux = actuels.includes(type) ? actuels.filter((t) => t !== type) : [...actuels, type];
    await client.query(
      `insert into public.gta_favoris (id_collaborateur, types) values ($1, $2)
       on conflict (id_collaborateur) do update set types = excluded.types, updated_at = now()`,
      [u.id, nouveaux],
    );
    await client.query("commit");
    return nouveaux;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
