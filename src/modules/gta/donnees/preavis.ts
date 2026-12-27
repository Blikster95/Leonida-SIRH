import "server-only";
import type { PoolClient } from "pg";
import { joursDeLaDemande } from "./annulation";
import { versFermetures } from "./calendrier";
import { lireFermetures } from "./parametrage";

/*
 * « Préavis en cours » : motif de présence posé par la sortie d'un salarié (module Parcours, `src/workflows/sortie.ts`), dans la
 * transaction de l'appelant, qui vérifie aussi les droits. Il ne débite rien et se superpose à toute autre demande.
 */

/** Pose un préavis validé du `debut` à la `fin` incluse, et renvoie son numéro ; null si la fin précède le début. */
export async function poserPreavis(client: PoolClient, salarie: number, debut: string, fin: string, auteur: number): Promise<number | null> {
  if (fin < debut) return null;
  const periode = { dateDebut: debut, demiJourneeDebut: "JOURNEE", dateFin: fin, demiJourneeFin: "JOURNEE" } as const;
  const jours = joursDeLaDemande(periode, versFermetures(await lireFermetures(client))).length;
  const { rows } = await client.query<{ id: number }>(
    `insert into public.gta_demandes (id_collaborateur, type_demande, date_debut, date_fin, nb_jours_ouvres, statut, id_valideur, decided_at)
     values ($1, 'PREAVIS', $2::date, $3::date, $4, 'VALIDEE', $5, now()) returning id`,
    [salarie, debut, fin, jours, auteur],
  );
  return rows[0].id;
}

/** Supprime le préavis d'une sortie annulée. */
export async function retirerPreavis(client: PoolClient, id: number, salarie: number): Promise<void> {
  await client.query("delete from public.gta_demandes where id = $1 and id_collaborateur = $2 and type_demande = 'PREAVIS'", [id, salarie]);
}
