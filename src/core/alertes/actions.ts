"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/core/db";
import { exigerUtilisateur } from "@/core/auth/session";
import { estLienInterne } from "./creer";
import { aUnLienCible } from "./types";
import { idPositif } from "@/core/outils";

const lireEntier = (donnees: FormData, cle: string) => idPositif(donnees.get(cle));
const lireId = (donnees: FormData) => lireEntier(donnees, "id");

/** Dossier de « Mes échanges » d'où part l'action (la boîte de réception n'a pas de paramètre `vue`). */
const lireVue = (donnees: FormData) => {
  const v = donnees.get("vue");
  return v === "corbeille" || v === "notifications" ? v : null;
};

const marquerLu = (id: number, idDestinataire: number) =>
  db().query("update public.alertes set lu = true where id = $1 and id_destinataire = $2 and not lu", [id, idDestinataire]);

/**
 * Ouvre le message dans le panneau de lecture de « Mes échanges » (réception, notifications ou corbeille) et le marque lu.
 * Clic sur une ligne de l'onglet « Notification » : lecture dans le panneau, sans redirection vers la demande.
 */
export async function ouvrirMessage(donnees: FormData) {
  const u = await exigerUtilisateur();
  const id = lireId(donnees);
  const vue = lireVue(donnees);
  if (!id) return;
  await marquerLu(id, u.id);
  revalidatePath("/", "layout");
  redirect(`/mes-echanges?${new URLSearchParams({ ...(vue ? { vue } : {}), id: String(id) })}`);
}

/**
 * Clic sur une notification de la bulle des pastilles, ou sur le bouton « Accéder à la demande » / « Voir le ticket » /
 * « Voir le document » du panneau de lecture de « Mes échanges » :
 * la marque lue et redirige vers la page concernée (`lien`, chemin interne enregistré à la création).
 * Sans lien exploitable, la notification s'ouvre simplement dans le panneau de lecture.
 */
export async function ouvrirNotification(donnees: FormData) {
  const u = await exigerUtilisateur();
  const id = lireId(donnees);
  if (!id) return;
  const { rows } = await db().query<{ lien: string }>(
    "update public.alertes set lu = true where id = $1 and id_destinataire = $2 and module is not null returning lien",
    [id, u.id],
  );
  revalidatePath("/", "layout");
  const lien = rows[0]?.lien ?? "";
  // Chemin interne uniquement (jamais « //hôte » ni une URL externe) et hors de la messagerie elle-même.
  if (estLienInterne(lien) && aUnLienCible(lien)) redirect(lien);
  redirect(`/mes-echanges?${new URLSearchParams({ vue: "notifications", id: String(id) })}`);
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
  // Reste dans le même dossier, sur la même page de la liste (ramenée à la dernière page si elle se vide).
  const page = lireEntier(donnees, "page");
  const vue = lireVue(donnees);
  const q = new URLSearchParams({ ...(vue ? { vue } : {}), ...(page && page > 1 ? { page: String(page) } : {}) }).toString();
  redirect(q ? `/mes-echanges?${q}` : "/mes-echanges");
}

/**
 * Ouverture d'un élément (ticket, document, demande) : ses notifications non lues destinées à l'utilisateur, désignées
 * par leur `lien` exact, passent en lu. Le bandeau du haut et les pastilles du menu baissent ensemble (même source).
 * Rafraîchit la mise en page seulement si quelque chose a été acquitté.
 */
export async function acquitterNotifications(liens: string[]): Promise<void> {
  const u = await exigerUtilisateur();
  const valides = (Array.isArray(liens) ? liens : []).filter((l) => typeof l === "string" && estLienInterne(l)).slice(0, 20);
  if (!valides.length) return;
  const { rowCount } = await db().query(
    "update public.alertes set lu = true where id_destinataire = $1 and not lu and module is not null and lien = any ($2::text[])",
    [u.id, valides],
  );
  if (rowCount) revalidatePath("/", "layout");
}
