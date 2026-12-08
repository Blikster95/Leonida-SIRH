import "server-only";
import { db } from "@/core/db";

/**
 * RGPD (EB § 7) : anonymise les cooptations sans contact depuis la durée de conservation paramétrée
 * (`retention_mois`) et supprime leur CV, via la fonction SQL `recrutement_anonymiser_cooptations`.
 * Appelée à l'ouverture de l'écran production ; peut aussi être planifiée côté base par le profil SIRH.
 */
export async function appliquerConservation(): Promise<number> {
  const { rows } = await db().query<{ n: number }>("select public.recrutement_anonymiser_cooptations() as n");
  return rows[0]?.n ?? 0;
}