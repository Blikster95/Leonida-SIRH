"use server";

import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { exigerUtilisateur, EN_POSTE } from "@/core/auth/session";
import { MIN_RECHERCHE, sansAccents, type Personne } from "./types";

const MAX_SUGGESTIONS = 10;

/**
 * Auto-complétion des destinataires (À, Cc, Cci) : salariés encore présents uniquement,
 * dont le prénom ou le nom commence par la saisie (casse et accents ignorés), triés par ordre alphabétique.
 * Lecture seule de la table centrale des salariés (`public.collaborateurs`).
 */
export async function chercherSalaries(saisie: string): Promise<Personne[]> {
  await exigerUtilisateur();
  const q = sansAccents(String(saisie ?? "").trim()).slice(0, 50);
  if (Array.from(q).length < MIN_RECHERCHE) return [];

  // Salariés présents (même condition que la connexion) ; la comparaison sans accents se fait ci-dessous.
  const { rows } = await db().query<{ id: number; prenom: string; nom: string }>(
    `select c.id_collaborateur as id, c.prenom, c.nom from public.collaborateurs c where ${EN_POSTE}`,
  );
  const commencePar = (s: string) => sansAccents(s).startsWith(q);
  return rows
    .filter((r) => commencePar(r.prenom) || commencePar(r.nom))
    .map((r) => ({ id: r.id, nom: `${r.prenom} ${nomPropre(r.nom)}` }))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" }))
    .slice(0, MAX_SUGGESTIONS);
}

/**
 * Destinataire pré-rempli d'un nouveau message (`/mes-echanges?nouveau=1&a=<matricule>`, ex. organigramme de l'ADP) :
 * salarié présent uniquement, jamais soi-même ; null sinon (le champ « À » reste vide).
 */
export async function lireDestinataire(brut: string | undefined): Promise<Personne | null> {
  const u = await exigerUtilisateur();
  if (!brut || !/^[1-9]\d{0,8}$/.test(brut) || Number(brut) === u.id) return null;
  const { rows } = await db().query<{ id: number; prenom: string; nom: string }>(
    `select c.id_collaborateur as id, c.prenom, c.nom from public.collaborateurs c where c.id_collaborateur = $1 and ${EN_POSTE}`,
    [Number(brut)],
  );
  return rows[0] ? { id: rows[0].id, nom: `${rows[0].prenom} ${nomPropre(rows[0].nom)}` } : null;
}
