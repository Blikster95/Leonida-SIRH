"use server";

import { redirect } from "next/navigation";
import { authentifier, authentifierDemo } from "./connexion";
import { fermerSession, ouvrirSession } from "./session";

export type EtatConnexion = { erreur?: string; email?: string };

export async function seConnecter(_: EtatConnexion, donnees: FormData): Promise<EtatConnexion> {
  const email = String(donnees.get("email") ?? "").trim().slice(0, 200);
  const motDePasse = String(donnees.get("mot_de_passe") ?? "").slice(0, 100);
  if (!email || !motDePasse) return { erreur: "Renseignez votre e-mail et votre mot de passe.", email };

  const jeton = await authentifier(email, motDePasse);
  // Message unique : ne révèle ni l'existence du compte ni son blocage.
  if (!jeton) {
    return { erreur: "E-mail ou mot de passe incorrect. Après 5 échecs, le compte est bloqué 15 minutes.", email };
  }
  await ouvrirSession(jeton);
  redirect("/"); // « / » oriente ensuite selon le rôle
}

export async function seConnecterDemo(donnees: FormData) {
  const jeton = await authentifierDemo(String(donnees.get("role") ?? ""));
  if (jeton) await ouvrirSession(jeton);
  redirect("/");
}

export async function seDeconnecter() {
  await fermerSession();
  redirect("/");
}
