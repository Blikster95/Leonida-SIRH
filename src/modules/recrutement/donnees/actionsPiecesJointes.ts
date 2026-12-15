"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { lireDocument } from "./actionsCandidatures";
import { lireAcces } from "./droits";
import { lirePiecesJointes } from "./fichier";
import { tracer } from "./historique";
import { lireParametresPilotage } from "./parametresPilotage";
import { compterPiecesJointes, droitsPiecesJointes, insererPiecesJointes, OBJETS_PIECE_JOINTE, type ObjetPieceJointe } from "./piecesJointes";
import { echec, RefusMetier, texte, transaction } from "./transaction";
import type { EtatAction } from "./types";
import { TYPES_DOCUMENT, type TypeDocument } from "./typesPilotage";
import { idPositif } from "@/core/outils";

/*
 * Pièces jointes des demandes, offres et candidatures (recette Lot 2, évolution A) : ajout, consultation et
 * suppression, avec contrôle du format réel, de la taille, du nombre et des droits (recalculés à chaque appel).
 * Chaque ajout et chaque suppression est tracé dans l'historique de l'objet.
 */

const CHEMIN = "/recrutement";
const lireObjet = (v: string): ObjetPieceJointe | null => ((OBJETS_PIECE_JOINTE as readonly string[]).includes(v) ? (v as ObjetPieceJointe) : null);

/** Ajoute un ou plusieurs fichiers (champ `pieces`) ; pour une candidature, le type de document (`type`). */
export async function ajouterPiecesJointes(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const objet = lireObjet(texte(f, "objet"));
  const id = idPositif(texte(f, "id"));
  if (!objet || !id) return echec("Pièce jointe invalide.");
  const droits = await droitsPiecesJointes(objet, id, a);
  if (!droits?.ajouter) return echec("Vous ne pouvez pas ajouter de pièce jointe ici.");
  const p = await lireParametresPilotage();
  const { pieces, erreur } = await lirePiecesJointes(f, { tailleMaxKo: p.pjTailleMaxKo, formats: p.pjFormats, maxFichiers: p.pjMaxParObjet });
  if (erreur) return echec(erreur);
  if (!pieces.length) return echec("Choisissez au moins un fichier.");
  const type = (texte(f, "type") || "AUTRE") as TypeDocument;
  if (objet === "CANDIDATURE" && !TYPES_DOCUMENT.includes(type)) return echec("Type de document invalide.");

  const r = await transaction(async (c) => {
    const noms = pieces.map((x) => x.nom).join(", ");
    if (objet === "CANDIDATURE") {
      const { rows } = await c.query<{ n: number }>("select count(*)::int as n from public.recrutement_documents where id_candidature = $1", [id]);
      if (rows[0].n + pieces.length > p.pjMaxParObjet) throw new RefusMetier(`${p.pjMaxParObjet} documents au maximum par candidature.`);
      for (const x of pieces)
        await c.query(
          "insert into public.recrutement_documents (id_candidature, type, nom_fichier, type_mime, contenu, id_auteur) values ($1, $2, $3, $4, $5, $6)",
          [id, type, x.nom, x.type, x.contenu, a.utilisateur.id],
        );
      await c.query("update public.recrutement_candidatures set updated_at = now(), dernier_contact_le = now() where id = $1", [id]);
      await tracer({ objet: "CANDIDATURE", idObjet: id, action: "DOCUMENT", auteur: a.utilisateur.id, nouvelle: `${type} : ${noms}` }, c);
    } else {
      if ((await compterPiecesJointes(c, objet, id)) + pieces.length > p.pjMaxParObjet)
        throw new RefusMetier(`${p.pjMaxParObjet} pièces jointes au maximum par ${objet === "DEMANDE" ? "demande" : "offre"}.`);
      await insererPiecesJointes(c, objet, id, pieces, a.utilisateur.id);
      await tracer({ objet, idObjet: id, action: "PIECE_JOINTE_AJOUT", auteur: a.utilisateur.id, nouvelle: noms }, c);
    }
    return { ok: true as const, message: pieces.length > 1 ? `${pieces.length} pièces jointes ajoutées.` : `« ${pieces[0].nom} » ajouté.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

type Piece = { idObjet: number; nom: string; idAuteur: number | null };

async function lirePiece(objet: ObjetPieceJointe, idPiece: number): Promise<Piece | null> {
  const { rows } = await db().query<Piece>(
    objet === "CANDIDATURE"
      ? `select id_candidature::int as "idObjet", nom_fichier as nom, id_auteur as "idAuteur" from public.recrutement_documents where id = $1`
      : `select ${objet === "DEMANDE" ? "id_demande" : "id_offre"}::int as "idObjet", nom_fichier as nom, id_auteur as "idAuteur"
           from public.recrutement_pieces_jointes where id = $1 and ${objet === "DEMANDE" ? "id_demande" : "id_offre"} is not null`,
    [idPiece],
  );
  return rows[0] ?? null;
}

/** Supprime une pièce jointe : équipe recrutement, ou auteur du fichier tant que la demande est modifiable. */
export async function supprimerPieceJointe(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const objet = lireObjet(texte(f, "objet"));
  const idPiece = idPositif(texte(f, "idPiece"));
  if (!objet || !idPiece) return echec("Pièce jointe invalide.");
  const piece = await lirePiece(objet, idPiece);
  if (!piece) return echec("Pièce jointe introuvable.");
  const droits = await droitsPiecesJointes(objet, piece.idObjet, a);
  if (!droits || !(droits.supprimerTout || (droits.ajouter && piece.idAuteur === a.utilisateur.id)))
    return echec("Vous ne pouvez pas supprimer cette pièce jointe.");
  const r = await transaction(async (c) => {
    await c.query(`delete from public.${objet === "CANDIDATURE" ? "recrutement_documents" : "recrutement_pieces_jointes"} where id = $1`, [idPiece]);
    await tracer(
      { objet, idObjet: piece.idObjet, action: objet === "CANDIDATURE" ? "DOCUMENT_SUPPRESSION" : "PIECE_JOINTE_SUPPRESSION", auteur: a.utilisateur.id, ancienne: piece.nom },
      c,
    );
    return { ok: true as const, message: `« ${piece.nom} » supprimé.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** Contenu d'une pièce jointe (base64), selon les droits. Documents de candidature : règle existante (tracée). */
export async function telechargerPieceJointe(
  objet: ObjetPieceJointe,
  idPiece: number,
): Promise<{ ok: true; nom: string; type: string; base64: string } | { ok: false; erreur: string }> {
  if (!lireObjet(objet) || !idPositif(idPiece)) return { ok: false, erreur: "Pièce jointe invalide." };
  if (objet === "CANDIDATURE") return lireDocument(idPiece);
  const a = await lireAcces();
  const piece = await lirePiece(objet, idPiece);
  const droits = piece ? await droitsPiecesJointes(objet, piece.idObjet, a) : null;
  if (!piece || !droits?.lire) return { ok: false, erreur: "Pièce jointe introuvable ou non autorisée." };
  const { rows } = await db().query<{ nom: string; type: string; contenu: Buffer }>(
    "select nom_fichier as nom, type_mime as type, contenu from public.recrutement_pieces_jointes where id = $1",
    [idPiece],
  );
  return { ok: true, nom: rows[0].nom, type: rows[0].type, base64: rows[0].contenu.toString("base64") };
}
