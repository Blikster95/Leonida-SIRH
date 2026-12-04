"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/core/db";
import { exigerUtilisateur } from "@/core/auth/session";

const lireEntier = (donnees: FormData, cle: string) => {
  const n = Number(donnees.get(cle));
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};
const lireId = (donnees: FormData) => lireEntier(donnees, "id");

/**
 * Ouvre le message dans le panneau de lecture de « Mes échanges » (réception ou corbeille) et le marque lu.
 * Utilisée aussi au clic sur une notification de la bulle : le mail correspondant s'affiche directement,
 * sur la page de la liste où il se trouve.
 */
export async function ouvrirMessage(donnees: FormData) {
  const u = await exigerUtilisateur();
  const id = lireId(donnees);
  const vue = donnees.get("vue") === "corbeille" ? "corbeille" : "reception";
  if (!id) return;
  await db().query("update public.alertes set lu = true where id = $1 and id_destinataire = $2 and not lu", [id, u.id]);
  revalidatePath("/", "layout");
  redirect(`/mes-echanges?${new URLSearchParams({ ...(vue === "corbeille" ? { vue } : {}), id: String(id) })}`);
}

/** Envoie l'alerte à la corbeille. Aucune action ne permet d'en supprimer ou de la vider. */
export async function supprimerAlerte(donnees: FormData) {
  const u = await exigerUtilisateur();
  const id = lireId(donnees);
  if (!id) return;
  await db().query(
    "update public.alertes set deleted_at = now() where id = $1 and id_destinataire = $2 and deleted_at is null",
    [id, u.id],
  );
  revalidatePath("/", "layout");
  // Reste sur la même page de la liste (ramenée à la dernière page si elle se vide).
  const page = lireEntier(donnees, "page");
  redirect(page && page > 1 ? `/mes-echanges?page=${page}` : "/mes-echanges");
}
