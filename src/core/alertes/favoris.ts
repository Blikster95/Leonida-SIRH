"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { nomPropre, service } from "@/core/auth/identite";
import { exigerUtilisateur, EN_POSTE } from "@/core/auth/session";
import { MIN_RECHERCHE, sansAccents, type Favori } from "./types";

const MAX_RESULTATS = 15;

type Ligne = { id: number; prenom: string; nom: string; intitule_poste: string; code_service: string };

const versFavori = (r: Ligne): Favori => ({
  id: r.id,
  nom: `${r.prenom} ${nomPropre(r.nom)}`,
  prenom: r.prenom,
  nomFamille: nomPropre(r.nom),
  poste: r.intitule_poste,
  service: service(r.code_service).libelle,
  matricule: r.id,
});

const COLONNES = "c.id_collaborateur as id, c.prenom, c.nom, c.intitule_poste, c.code_service";

/**
 * Contacts favoris du salarié connecté, triés par nom. Seuls les salariés encore présents sont proposés :
 * un favori sorti de l'entreprise reste en base mais n'apparaît plus.
 */
export async function lireFavoris(): Promise<Favori[]> {
  const u = await exigerUtilisateur();
  const { rows } = await db().query<Ligne>(
    `select ${COLONNES}
       from public.messages_favoris f
       join public.collaborateurs c on c.id_collaborateur = f.id_favori
      where f.id_utilisateur = $1 and ${EN_POSTE}`,
    [u.id],
  );
  return rows.map(versFavori).sort((a, b) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" }));
}

/**
 * Recherche de salariés à ajouter en favoris : présents uniquement, hors soi-même, dès 3 caractères ;
 * le prénom, le nom, le matricule, le code ou le libellé du service commence par la saisie (casse et accents ignorés).
 */
export async function chercherPourFavoris(saisie: string): Promise<Favori[]> {
  const u = await exigerUtilisateur();
  const q = sansAccents(String(saisie ?? "").trim()).slice(0, 50);
  if (Array.from(q).length < MIN_RECHERCHE) return [];
  const { rows } = await db().query<Ligne>(`select ${COLONNES} from public.collaborateurs c where ${EN_POSTE} and c.id_collaborateur <> $1`, [u.id]);
  const debut = (s: string) => sansAccents(s).startsWith(q);
  return rows
    .filter((r) => debut(r.prenom) || debut(r.nom) || String(r.id).startsWith(q) || debut(r.code_service) || debut(service(r.code_service).libelle))
    .map(versFavori)
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" }))
    .slice(0, MAX_RESULTATS);
}

const idValide = (id: unknown) => (Number.isSafeInteger(id) && (id as number) > 0 ? (id as number) : null);

/** Ajoute un salarié présent aux favoris (sans doublon, jamais soi-même). */
export async function ajouterFavori(idFavori: number): Promise<{ ok: boolean; erreur?: string }> {
  const u = await exigerUtilisateur();
  const id = idValide(idFavori);
  if (!id || id === u.id) return { ok: false, erreur: "Ce salarié ne peut pas être ajouté à vos favoris." };
  await db().query(
    `insert into public.messages_favoris (id_utilisateur, id_favori)
     select $1, c.id_collaborateur from public.collaborateurs c where c.id_collaborateur = $2 and ${EN_POSTE}
     on conflict do nothing`,
    [u.id, id],
  );
  revalidatePath("/mes-echanges");
  return { ok: true };
}

/** Retire un salarié des favoris du salarié connecté. */
export async function retirerFavori(idFavori: number): Promise<{ ok: boolean }> {
  const u = await exigerUtilisateur();
  const id = idValide(idFavori);
  if (id) await db().query("delete from public.messages_favoris where id_utilisateur = $1 and id_favori = $2", [u.id, id]);
  revalidatePath("/mes-echanges");
  return { ok: true };
}
