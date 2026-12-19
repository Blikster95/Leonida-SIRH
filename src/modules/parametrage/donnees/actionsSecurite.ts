"use server";

import { revalidatePath } from "next/cache";
import { confirmerIdentite } from "@/core/auth/connexion";
import { activerDoubleAuth, desactiverDoubleAuth, preparerDoubleAuth } from "@/core/auth/doubleAuth";
import { LONGUEUR_MAX } from "@/core/auth/politiqueMotDePasse";
import { sessionSecurite } from "./droitsSecurite";
import type { EtatAction } from "./types";

const REFUS = "Réservé à un administrateur RH, hors mode proxy.";
const IDENTITE = "Mot de passe ou code incorrect. Après 5 échecs, le compte est bloqué 15 minutes.";

/** Chacun ne gère que sa propre double authentification : jamais pendant une simulation. */
async function monCompte() {
  const s = await sessionSecurite();
  return s && !s.simulation ? s.reel.id : null;
}

const motDePasse = (f: FormData) => String(f.get("mot_de_passe") ?? "").slice(0, LONGUEUR_MAX);
const code = (f: FormData) => String(f.get("code") ?? "").replace(/\s/g, "").slice(0, 6);

export type EtatPreparation = { erreur?: string; uri?: string };

/** Après contrôle du mot de passe, crée un secret encore inactif : il n'est montré qu'une fois. */
export async function preparer2fa(_: EtatPreparation, f: FormData): Promise<EtatPreparation> {
  const id = await monCompte();
  if (!id) return { erreur: REFUS };
  if (!(await confirmerIdentite(id, motDePasse(f), null))) return { erreur: "Mot de passe incorrect. Après 5 échecs, le compte est bloqué 15 minutes." };
  const uri = await preparerDoubleAuth(id);
  return uri ? { uri } : { erreur: "La double authentification est déjà active sur votre compte." };
}

export async function activer2fa(_: EtatAction, f: FormData): Promise<EtatAction> {
  const id = await monCompte();
  if (!id) return { ok: false, erreur: REFUS };
  try {
    if (!(await activerDoubleAuth(id, code(f)))) return { ok: false, erreur: "Code incorrect. Vérifiez l'heure de votre téléphone, puis saisissez le code affiché." };
  } catch (e) {
    console.error("activer2fa :", e instanceof Error ? e.message : "erreur inconnue");
    return { ok: false, erreur: "Activation impossible : erreur technique (la migration 0047 est-elle appliquée ?)." };
  }
  revalidatePath("/parametrage");
  return { ok: true, message: "Double authentification activée.", jeton: Date.now() };
}

export async function desactiver2fa(_: EtatAction, f: FormData): Promise<EtatAction> {
  const id = await monCompte();
  if (!id) return { ok: false, erreur: REFUS };
  if (!(await confirmerIdentite(id, motDePasse(f), code(f)))) return { ok: false, erreur: `${IDENTITE} Un code ne sert qu'une fois : attendez le suivant si vous venez de l'utiliser.` };
  try {
    await desactiverDoubleAuth(id);
  } catch (e) {
    console.error("desactiver2fa :", e instanceof Error ? e.message : "erreur inconnue");
    return { ok: false, erreur: "Désactivation impossible : erreur technique." };
  }
  revalidatePath("/parametrage");
  return { ok: true, message: "Double authentification désactivée.", jeton: Date.now() };
}
