"use server";

import { redirect } from "next/navigation";
import { logSecurityEvent } from "@/core/securite";
import { activer, examinerLien, type EtatLien } from "./activation";
import { authentifier, authentifierDemo, remplacerMotDePasse } from "./connexion";
import { defautsMotDePasse, LONGUEUR_MAX } from "./politiqueMotDePasse";
import { fermerSession, ouvrirSession, sessionCourante } from "./session";

export type EtatConnexion = { erreur?: string; codeRequis?: boolean };

export async function seConnecter(_: EtatConnexion, donnees: FormData): Promise<EtatConnexion> {
  const identifiant = String(donnees.get("email") ?? "").trim().slice(0, 200);
  const motDePasse = String(donnees.get("mot_de_passe") ?? "").slice(0, LONGUEUR_MAX);
  const code = String(donnees.get("code") ?? "").replace(/\s/g, "").slice(0, 6);
  if (!identifiant || !motDePasse) return { erreur: "Renseignez votre identifiant et votre mot de passe." };

  const r = await authentifier(identifiant, motDePasse, code);
  // Message unique : ne révèle ni l'existence du compte ni son blocage.
  if (!r) {
    return { erreur: "Identifiant ou mot de passe incorrect. Après 5 échecs, le compte est bloqué 15 minutes.", codeRequis: code !== "" };
  }
  if ("codeRequis" in r) return { codeRequis: true };
  await ouvrirSession(r.compte);
  redirect("/"); // « / » oriente ensuite selon le rôle
}

export async function seConnecterDemo(donnees: FormData) {
  const compte = await authentifierDemo(String(donnees.get("role") ?? ""));
  if (compte) {
    await ouvrirSession(compte);
    await logSecurityEvent({ action: "LOGIN_SUCCESS", acteur: compte.id, ressource: { type: "compte", id: compte.id }, metadata: { demo: true } });
  }
  redirect("/");
}

export async function seDeconnecter() {
  await fermerSession();
  redirect("/");
}

/** Page publique « Activer mon compte » : état du lien reçu. Ne consomme rien. */
export async function verifierLien(jeton: string): Promise<EtatLien> {
  return examinerLien(String(jeton ?? ""));
}

export type EtatActivation = { erreur?: string; ok?: { identifiant: string }; refus?: EtatLien };

/** Choix du premier mot de passe : le lien n'est consommé que si le compte est créé. */
export async function activerCompte(_: EtatActivation, donnees: FormData): Promise<EtatActivation> {
  const champ = (nom: string) => String(donnees.get(nom) ?? "").slice(0, LONGUEUR_MAX + 1);
  const [jeton, nouveau, confirmation] = [champ("jeton"), champ("nouveau"), champ("confirmation")];
  const defauts = defautsMotDePasse(nouveau);
  if (defauts.length) return { erreur: `Mot de passe refusé. Il manque : ${defauts.join(", ")}.` };
  if (nouveau !== confirmation) return { erreur: "La confirmation ne correspond pas au mot de passe." };
  const r = await activer(jeton, nouveau);
  return r.etat === "OK" ? { ok: { identifiant: r.identifiant } } : { refus: r };
}

export type EtatMotDePasse = { erreur?: string; ok?: boolean };

export async function changerMotDePasse(_: EtatMotDePasse, donnees: FormData): Promise<EtatMotDePasse> {
  const s = await sessionCourante();
  if (!s) redirect("/");
  if (s.simulation) return { erreur: "Impossible en mode proxy : quittez la simulation pour changer votre mot de passe." };
  const champ = (nom: string) => String(donnees.get(nom) ?? "").slice(0, LONGUEUR_MAX + 1);
  const [actuel, nouveau, confirmation] = [champ("actuel"), champ("nouveau"), champ("confirmation")];
  const defauts = defautsMotDePasse(nouveau);
  if (defauts.length) return { erreur: `Nouveau mot de passe refusé. Il manque : ${defauts.join(", ")}.` };
  if (nouveau !== confirmation) return { erreur: "La confirmation ne correspond pas au nouveau mot de passe." };
  if (nouveau === actuel) return { erreur: "Le nouveau mot de passe doit être différent de l'actuel." };
  const compte = await remplacerMotDePasse(s.reel.id, actuel, nouveau);
  if (!compte) return { erreur: "Mot de passe actuel incorrect. Après 5 échecs, le compte est bloqué 15 minutes." };
  await ouvrirSession(compte);
  return { ok: true };
}
