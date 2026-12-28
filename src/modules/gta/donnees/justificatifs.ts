"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { exigerUtilisateur } from "@/core/auth/session";
import { lireAcces } from "./droits";
import { lireFichier } from "./fichier";
import { justificatifPour, type ContenuJustificatif, type EtatAction, type TypeDemande, type TypeJustificatif } from "./types";
import { idPositif } from "@/core/outils";

/*
 * Justificatifs des demandes GTA (`public.gta_justificatifs`), toujours relus côté serveur avec contrôle d'accès :
 *   - le demandeur voit et remplace le sien (remplacement tant que la demande est EN_ATTENTE) ;
 *   - un manager voit ceux de ses subordonnés directs, RH / Admin ceux de toute l'entreprise (espaces Manager et Expert) ;
 *   - celui d'un BROUILLON n'est visible que de son auteur, qui le modifie en reprenant le brouillon.
 */

const CHEMIN = "/gta";

/** Contenu d'un justificatif (base64), pour l'aperçu dans le navigateur. */
export async function lireContenuJustificatif(idDemande: number): Promise<ContenuJustificatif> {
  const acces = await lireAcces();
  const id = idPositif(idDemande);
  if (!id) return { ok: false, erreur: "Demande invalide." };
  const { rows } = await db().query<{
    nom: string;
    type: TypeJustificatif;
    contenu: Buffer;
    idCollaborateur: number;
    idManager: number | null;
    statut: string;
  }>(
    `select j.nom_fichier as nom, j.type_mime as type, j.contenu, d.statut,
            d.id_collaborateur as "idCollaborateur", c.id_manager as "idManager"
       from public.gta_justificatifs j
       join public.gta_demandes d on d.id = j.id_demande
       join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur
      where j.id_demande = $1`,
    [id],
  );
  const l = rows[0];
  const autorise =
    !!l &&
    (l.idCollaborateur === acces.utilisateur.id ||
      (l.statut !== "BROUILLON" && acces.manager && (acces.idManager === null || l.idManager === acces.idManager)));
  // Même réponse si le fichier n'existe pas ou est hors périmètre : rien n'indique qu'il existe.
  if (!l || !autorise) return { ok: false, erreur: "Justificatif introuvable ou hors de votre périmètre." };
  return { ok: true, nom: l.nom, type: l.type, base64: l.contenu.toString("base64") };
}

/** Remplace (ou ajoute) le justificatif d'une demande EN_ATTENTE du salarié connecté. */
export async function remplacerJustificatif(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const u = await exigerUtilisateur();
  const id = idPositif(f.get("id"));
  if (!id) return { ok: false, erreur: "Demande invalide." };
  const { fichier, erreur } = await lireFichier(f);
  if (erreur) return { ok: false, erreur };
  if (!fichier) return { ok: false, erreur: "Choisissez un fichier PDF, JPG ou PNG." };

  const client = await db().connect();
  try {
    await client.query("begin");
    // Verrou : la demande ne peut pas être validée ou annulée pendant le remplacement.
    const { rows } = await client.query<{ statut: string; type: TypeDemande }>(
      `select statut, type_demande as type from public.gta_demandes
        where id = $1 and id_collaborateur = $2 for update`,
      [id, u.id],
    );
    const d = rows[0];
    const refus = !d
      ? "Demande introuvable."
      : d.statut !== "EN_ATTENTE"
        ? "Le justificatif ne peut plus être modifié : la demande a déjà été traitée."
        : justificatifPour(d.type) === "AUCUN"
          ? "Ce motif ne prévoit pas de justificatif."
          : null;
    if (refus) {
      await client.query("rollback");
      return { ok: false, erreur: refus };
    }
    await client.query(
      `insert into public.gta_justificatifs (id_demande, nom_fichier, type_mime, taille, contenu)
       values ($1, $2, $3, $4, $5)
       on conflict (id_demande) do update
         set nom_fichier = excluded.nom_fichier, type_mime = excluded.type_mime, taille = excluded.taille,
             contenu = excluded.contenu, created_at = now()`,
      [id, fichier.nom, fichier.type, fichier.contenu.length, fichier.contenu],
    );
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }

  revalidatePath(CHEMIN);
  return { ok: true, message: "Justificatif mis à jour.", jeton: Date.now() };
}
