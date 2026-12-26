"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, enTransaction } from "@/core/db";
import { idPositif } from "@/core/outils";
import { logSecurityEvent } from "@/core/securite";
import { ACCUEIL, cloreSimulations, EN_POSTE, sessionCourante, type Role } from "./session";

/**
 * Mode proxy : un RH_ADMIN utilise l'application avec l'identité et les droits d'un autre compte.
 * Le rôle vérifié est toujours celui du VRAI compte connecté, relu en base, jamais celui du compte simulé.
 */
async function sessionAdmin() {
  const s = await sessionCourante();
  return s?.reel.role === "RH_ADMIN" ? s : null;
}

export type CompteSimulable = { id: number; nom: string; prenom: string; service: string; role: Role };

/** Comptes simulables : salariés présents ayant un compte, hors soi-même (10 au plus). */
export async function chercherComptes(saisie: string): Promise<CompteSimulable[]> {
  const s = await sessionAdmin();
  if (!s) return [];
  const mots = String(saisie ?? "")
    .trim()
    .slice(0, 80)
    .split(/\s+/)
    .map((m) => `%${m.replace(/[\\%_]/g, "\\$&")}%`);
  const { rows } = await db().query<CompteSimulable>(
    `select c.id_collaborateur as id, c.nom, c.prenom, c.code_service as service, c.profil_acces as role
       from public.collaborateurs c join public.comptes_acces a using (id_collaborateur)
      where ${EN_POSTE} and c.id_collaborateur <> $1
        and concat_ws(' ', c.prenom, c.nom, c.email, c.id_collaborateur, c.code_service, c.profil_acces) ilike all ($2::text[])
      order by c.nom, c.prenom, c.id_collaborateur limit 10`,
    [s.reel.id, mots],
  );
  return rows;
}

export async function demarrerSimulation(idCible: number): Promise<{ erreur: string }> {
  const s = await sessionAdmin();
  if (!s) return { erreur: "Le mode proxy est réservé aux administrateurs RH." };
  const cible = idPositif(idCible);
  if (!cible || cible === s.reel.id) return { erreur: "Choisissez un autre compte que le vôtre." };

  // Simulation et trace dans la même transaction : l'une n'existe jamais sans l'autre.
  const ok = await enTransaction(async (client) => {
    const { rows } = await client.query<{ role: Role }>(
      `select c.profil_acces as role from public.collaborateurs c join public.comptes_acces a using (id_collaborateur)
        where c.id_collaborateur = $1 and ${EN_POSTE}`,
      [cible],
    );
    if (!rows[0]) return false;
    await cloreSimulations(client, s.reel.id, s.jeton.session, "changement_de_compte");
    const { rows: creee } = await client.query<{ id: string }>(
      "insert into public.securite_simulations (id_session, id_acteur, id_cible) values ($1, $2, $3) returning id",
      [s.jeton.session, s.reel.id, cible],
    );
    await logSecurityEvent(
      {
        action: "PROXY_START",
        acteur: s.reel.id,
        utilisateurEffectif: cible,
        ressource: { type: "compte", id: cible },
        metadata: { role_simule: rows[0].role, simulation: creee[0].id },
      },
      client,
    );
    return true;
  });
  if (!ok) return { erreur: "Compte introuvable, salarié sorti ou pas encore embauché." };
  revalidatePath("/", "layout");
  redirect(ACCUEIL);
}

export async function quitterSimulation() {
  const s = await sessionCourante();
  if (!s) redirect("/");
  await enTransaction((client) => cloreSimulations(client, s.reel.id, s.jeton.session, "quitter"));
  revalidatePath("/", "layout");
  redirect(ACCUEIL);
}
