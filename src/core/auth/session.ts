import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/core/db";
import { COOKIE, DUREE_S, signer, verifier, type Jeton } from "./jeton";

/**
 * Condition SQL (alias c) : salarié encore présent. Le jour de sortie est le dernier jour
 * d'accès, heure de Paris. Appliquée à la connexion ET à chaque requête d'une session ouverte.
 */
export const PRESENT =
  "(c.date_fin_contrat is null or c.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)";

export type Role = "RH_ADMIN" | "MANAGER" | "COLLABORATEUR";
export type Utilisateur = { id: number; nom: string; prenom: string; code_service: string; role: Role };

/** Identité et rôle réels, relus en base à chaque requête (jamais fournis par le navigateur). */
export const utilisateurCourant = cache(async (): Promise<Utilisateur | null> => {
  const jeton = await verifier((await cookies()).get(COOKIE)?.value);
  if (!jeton) return null;
  const { rows } = await db().query<Utilisateur>(
    `select c.id_collaborateur as id, c.nom, c.prenom, c.code_service, c.profil_acces as role
       from public.comptes_acces a join public.collaborateurs c using (id_collaborateur)
      where c.id_collaborateur = $1 and a.version_session = $2 and ${PRESENT}`,
    [jeton.id, jeton.version],
  );
  return rows[0] ?? null;
});

export async function exigerUtilisateur(): Promise<Utilisateur> {
  return (await utilisateurCourant()) ?? redirect("/");
}

/** Page d'arrivée après connexion, commune à tous les profils. */
export const ACCUEIL = "/accueil";

export async function ouvrirSession(jeton: Jeton) {
  (await cookies()).set(COOKIE, await signer(jeton), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DUREE_S,
  });
}

/** Supprime le cookie et invalide tous les jetons déjà émis pour ce compte. */
export async function fermerSession() {
  const u = await utilisateurCourant();
  if (u) {
    await db().query(
      "update public.comptes_acces set version_session = version_session + 1 where id_collaborateur = $1",
      [u.id],
    );
  }
  (await cookies()).delete(COOKIE);
}
