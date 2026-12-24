import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { salarieConserve } from "@/core/securite";
import { MOTIFS_EXCLUS, type Evenement } from "./reglesEvenements";

/**
 * Événements d'absence d'un salarié, lus directement dans la GTA (public.gta_demandes) : demandes validées,
 * hors télétravail et heures supplémentaires, plus celles supprimées par la RH (gardées pour la trace).
 * `verrouiller` : verrou des demandes pour une correction en transaction.
 */
export async function lireEvenements(id: number, client?: PoolClient, verrouiller = false): Promise<(Evenement & { nb_jours: number })[]> {
  const { rows } = await (client ?? db()).query<Evenement & { nb_jours: number }>(
    `select d.id, d.type_demande as type, d.date_debut::text, d.demi_journee_debut, d.date_fin::text, d.demi_journee_fin,
            d.nb_jours_ouvres::float8 as nb_jours, coalesce(s.modifie, false) as modifie, coalesce(s.supprime, false) as supprime
       from public.gta_demandes d
       left join public.adp_evenements_suivi s on s.id_demande = d.id
      where d.id_collaborateur = $1 and d.type_demande <> all($2::text[])
        and (d.statut = 'VALIDEE' or s.supprime)
        and exists (select 1 from public.collaborateurs c where c.id_collaborateur = d.id_collaborateur and ${salarieConserve("c")})
      order by d.date_debut, d.id
      ${verrouiller ? "for update of d" : ""}`,
    [id, MOTIFS_EXCLUS],
  );
  return rows;
}
