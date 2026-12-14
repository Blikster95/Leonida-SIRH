import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { lireCandidatureRh } from "./candidatures";
import { lireDemande } from "./demandes";
import type { AccesRecrutement } from "./droits";
import type { PieceLue } from "./fichier";
import { lireOffreFiche } from "./offres";
import { STATUTS_DEMANDE_MODIFIABLES, type PieceJointe, type TypeDocument } from "./typesPilotage";

/*
 * Pièces jointes (recette Lot 2, évolution A) : fiche de poste ou tout document utile au suivi.
 *   - DEMANDE : équipe recrutement (ajout et suppression) ; manager du périmètre en lecture ; l'auteur de la
 *     demande en ajoute et retire les siennes tant que la demande est modifiable (brouillon, complément, refus).
 *   - OFFRE : équipe recrutement uniquement (documents internes).
 *   - CANDIDATURE : documents de la candidature (`recrutement_documents`), équipe recrutement ; le manager
 *     du périmètre ne consulte que le CV et la lettre (règle existante, `documentAutorise`).
 * Les droits sont toujours recalculés côté serveur à partir de l'objet, jamais fournis par le navigateur.
 */

export type ObjetPieceJointe = "DEMANDE" | "OFFRE" | "CANDIDATURE";
export const OBJETS_PIECE_JOINTE: readonly ObjetPieceJointe[] = ["DEMANDE", "OFFRE", "CANDIDATURE"];
export type DroitsPieceJointe = { lire: boolean; ajouter: boolean; supprimerTout: boolean };

const TOUT: DroitsPieceJointe = { lire: true, ajouter: true, supprimerTout: true };

/** Droits de l'utilisateur sur les pièces jointes d'un objet ; `null` si l'objet lui est invisible. */
export async function droitsPiecesJointes(objet: ObjetPieceJointe, id: number, a: AccesRecrutement): Promise<DroitsPieceJointe | null> {
  if (objet === "OFFRE") return a.production && (await lireOffreFiche(id, a.idPortefeuille)) ? TOUT : null;
  if (objet === "CANDIDATURE") return a.production && (await lireCandidatureRh(id, a)) ? TOUT : null;
  if (a.production && (await lireDemande(id, a, true))) return TOUT;
  const d = await lireDemande(id, a, false);
  if (!d) return null;
  const auteur = d.idDemandeur === a.utilisateur.id && STATUTS_DEMANDE_MODIFIABLES.includes(d.statut);
  return { lire: true, ajouter: auteur, supprimerTout: false };
}

type Ligne = { id: number; nom: string; type: string; taille: number; idAuteur: number | null; prenom: string | null; nomAuteur: string | null; ajouteLe: string; categorie?: TypeDocument };

const versPiece = (l: Ligne): PieceJointe & { categorie?: TypeDocument } => ({
  id: l.id,
  nom: l.nom,
  type: l.type,
  taille: Number(l.taille),
  idAuteur: l.idAuteur,
  auteur: l.prenom ? `${l.prenom} ${nomPropre(l.nomAuteur ?? "")}` : null,
  ajouteLe: l.ajouteLe,
  ...(l.categorie ? { categorie: l.categorie } : {}),
});

/** Liste des pièces jointes d'un objet (sans leur contenu). Appeler après `droitsPiecesJointes`. */
export async function listerPiecesJointes(objet: ObjetPieceJointe, id: number): Promise<(PieceJointe & { categorie?: TypeDocument })[]> {
  if (objet === "CANDIDATURE") {
    const { rows } = await db().query<Ligne>(
      `select d.id::int as id, d.nom_fichier as nom, d.type_mime as type, octet_length(d.contenu) as taille, d.id_auteur as "idAuteur",
              c.prenom, c.nom as "nomAuteur", d.ajoute_le::text as "ajouteLe", d.type as categorie
         from public.recrutement_documents d left join public.collaborateurs c on c.id_collaborateur = d.id_auteur
        where d.id_candidature = $1 order by d.ajoute_le, d.id`,
      [id],
    );
    return rows.map(versPiece);
  }
  const { rows } = await db().query<Ligne>(
    `select p.id::int as id, p.nom_fichier as nom, p.type_mime as type, p.taille, p.id_auteur as "idAuteur",
            c.prenom, c.nom as "nomAuteur", p.ajoute_le::text as "ajouteLe"
       from public.recrutement_pieces_jointes p left join public.collaborateurs c on c.id_collaborateur = p.id_auteur
      where ${objet === "DEMANDE" ? "p.id_demande" : "p.id_offre"} = $1 order by p.ajoute_le, p.id`,
    [id],
  );
  return rows.map(versPiece);
}

/** Nombre de pièces jointes déjà rattachées (contrôle du maximum par objet). */
export async function compterPiecesJointes(c: PoolClient, objet: "DEMANDE" | "OFFRE", id: number): Promise<number> {
  const { rows } = await c.query<{ n: number }>(
    `select count(*)::int as n from public.recrutement_pieces_jointes where ${objet === "DEMANDE" ? "id_demande" : "id_offre"} = $1`,
    [id],
  );
  return rows[0].n;
}

/** Enregistre des pièces jointes sur une demande ou une offre, dans la transaction appelante. */
export async function insererPiecesJointes(c: PoolClient, objet: "DEMANDE" | "OFFRE", id: number, pieces: PieceLue[], auteur: number) {
  for (const p of pieces)
    await c.query(
      `insert into public.recrutement_pieces_jointes (${objet === "DEMANDE" ? "id_demande" : "id_offre"}, nom_fichier, type_mime, taille, contenu, id_auteur)
       values ($1, $2, $3, $4, $5, $6)`,
      [id, p.nom, p.type, p.contenu.length, p.contenu, auteur],
    );
}
