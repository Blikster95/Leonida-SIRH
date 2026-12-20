"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { idPositif } from "@/core/outils";
import { lireFiche, STATUTS_RESERVANT } from "./catalogue";
import { lireAcces, lireValideurManager, lireValideursRh } from "./droits";
import { tracer } from "./historique";
import { notifier } from "./notifications";
import { lireProposition } from "./propositions";
import { echec, prochaineReference, RefusMetier, texte, transaction } from "./transaction";
import type { EtatAction } from "./types";

/*
 * Actions du parcours salarié (tous profils, y compris stagiaires, alternants et freelances) :
 * demande d'inscription (F1-07, RG-07 : elle devient un besoin du Lot 2), annulation, souhaits (F1-09).
 */

const CHEMIN = "/formation";

/** « Demander à m'inscrire » : sur une session ouverte, ou sans session (besoin transmis au Lot 2). */
export async function demanderInscription(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const idFormation = idPositif(texte(f, "formation"));
  const idSession = texte(f, "session") ? idPositif(texte(f, "session")) : null;
  const commentaire = texte(f, "commentaire").slice(0, 1000) || null;
  if (!idFormation || (texte(f, "session") && !idSession)) return echec("Demande invalide.");
  const fiche = await lireFiche(idFormation, a);
  if (!fiche || fiche.statut !== "PUBLIEE") return echec("Cette formation n’est pas ouverte aux demandes.");
  if (idSession) {
    const s = fiche.sessions.find((x) => x.id === idSession);
    if (!s) return echec("Session introuvable.");
    if (s.etat !== "OUVERTE" || s.inscriptionsCloses) return echec("Cette session n’accepte plus de demande (complète, terminée, annulée ou inscriptions closes).");
  }

  // Lot 2 : la demande devient un besoin (source « Demande d’inscription ») validé par le manager direct puis les RH.
  const valideur = await lireValideurManager(a.utilisateur.id);
  let idBesoin = 0;
  const r = await transaction(async (c) => {
    // Verrou sur la session : deux demandes simultanées ne dépassent pas le nombre de places.
    if (idSession) {
      const { rows } = await c.query<{ libres: number }>(
        `select s.places - (select count(*)::int from public.formation_demandes_inscription d where d.id_session = s.id and d.statut = any($2)) as libres
           from public.formation_sessions s where s.id = $1 and s.id_formation = $3 and not s.annulee for update`,
        [idSession, STATUTS_RESERVANT, idFormation],
      );
      if (!rows[0] || rows[0].libres <= 0) throw new RefusMetier("Cette session est complète.");
    }
    const { rows: deja } = await c.query(
      `select 1 from public.formation_demandes_inscription where id_collaborateur = $1 and id_formation = $2
          and coalesce(id_session, 0) = coalesce($3, 0) and statut not in ('ANNULEE', 'REFUSEE')`,
      [a.utilisateur.id, idFormation, idSession],
    );
    if (deja.length) throw new RefusMetier("Vous avez déjà une demande en cours pour cette formation.");
    const { rows } = await c.query<{ id: number }>(
      `insert into public.formation_demandes_inscription (id_collaborateur, id_formation, id_session, commentaire)
       values ($1, $2, $3, $4) returning id::int as id`,
      [a.utilisateur.id, idFormation, idSession, commentaire],
    );
    await tracer({ objet: "INSCRIPTION", idObjet: rows[0].id, action: "INSCRIPTION_DEMANDE", auteur: a.utilisateur.id, nouvelle: fiche.intitule, commentaire }, c);
    const reference = await prochaineReference(c, "BES", "formation_besoins");
    const { rows: besoin } = await c.query<{ id: number }>(
      `insert into public.formation_besoins (reference, source, statut, id_demandeur, id_formation, id_session, motif, justification, id_valideur_manager, soumis_le)
       values ($1, 'INSCRIPTION', 'SOUMIS', $2, $3, $4, 'MONTEE_COMPETENCE', $5, $6, now()) returning id::int as id`,
      [reference, a.utilisateur.id, idFormation, idSession, commentaire ?? "Demande d’inscription depuis le catalogue", valideur],
    );
    await c.query("insert into public.formation_besoins_beneficiaires values ($1, $2)", [besoin[0].id, a.utilisateur.id]);
    await c.query("update public.formation_demandes_inscription set id_besoin = $2 where id = $1", [rows[0].id, besoin[0].id]);
    await tracer({ objet: "BESOIN", idObjet: besoin[0].id, action: "BESOIN_SOUMISSION", auteur: a.utilisateur.id, nouvelle: "SOUMIS", commentaire: fiche.intitule }, c);
    idBesoin = besoin[0].id;
    return { ok: true as const, message: "Demande transmise. Votre manager et l’équipe formation la traiteront (suivi dans « Mes demandes »)." };
  });

  if (r.ok) {
    // Le manager direct est informé (périmètre N-1) ; à défaut (directeur général), l'équipe formation.
    const destinataires = valideur ? [valideur] : (await lireValideursRh()).map((v) => v.id);
    await notifier(
      destinataires,
      "VERT",
      `Demande de formation : ${a.utilisateur.prenom} ${nomPropre(a.utilisateur.nom)}`,
      `/formation?onglet=besoins&besoin=${idBesoin}`,
      `${a.utilisateur.prenom} ${nomPropre(a.utilisateur.nom)} demande à suivre « ${fiche.intitule} ».${commentaire ? `\n\nCommentaire : ${commentaire}` : ""}\n\nElle est à valider dans « Besoins » (manager puis RH).`,
    );
  }
  revalidatePath(CHEMIN);
  return r;
}

/** Annule sa propre demande tant qu'elle n'a pas été traitée. */
export async function annulerDemande(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const id = idPositif(texte(f, "demande"));
  if (!id) return echec("Demande invalide.");
  const r = await transaction(async (c) => {
    const { rows: maj } = await c.query<{ besoin: number | null }>(
      "update public.formation_demandes_inscription set statut = 'ANNULEE', updated_at = now() where id = $1 and id_collaborateur = $2 and statut = 'TRANSMISE' returning id_besoin::int as besoin",
      [id, a.utilisateur.id],
    );
    const rowCount = maj.length;
    if (maj[0]?.besoin)
      await c.query("update public.formation_besoins set statut = 'ANNULE', updated_at = now() where id = $1 and statut in ('SOUMIS', 'A_COMPLETER')", [maj[0].besoin]);
    if (!rowCount) throw new RefusMetier("Cette demande ne peut plus être annulée.");
    await tracer({ objet: "INSCRIPTION", idObjet: id, action: "INSCRIPTION_ANNULATION", auteur: a.utilisateur.id, ancienne: "TRANSMISE", nouvelle: "ANNULEE" }, c);
    return { ok: true as const, message: "Demande annulée." };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** Ajoute ou retire une formation de ses souhaits (F1-09). */
export async function basculerSouhait(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const id = idPositif(texte(f, "formation"));
  if (!id || !(await lireFiche(id, a))) return echec("Formation introuvable.");
  const { rowCount } = await db().query("delete from public.formation_souhaits where id_collaborateur = $1 and id_formation = $2", [a.utilisateur.id, id]);
  if (!rowCount)
    await db().query("insert into public.formation_souhaits (id_collaborateur, id_formation) values ($1, $2) on conflict do nothing", [a.utilisateur.id, id]);
  revalidatePath(CHEMIN);
  return { ok: true, message: rowCount ? "Retirée de vos souhaits." : "Ajoutée à vos souhaits." };
}

/** Contenu d'un support de formation (module e-learning lisible dans le SIRH), selon l'accès à la fiche. */
export async function lireSupportFormation(idSupport: number): Promise<{ ok: true; nom: string; type: string; base64: string } | { ok: false; erreur: string }> {
  const a = await lireAcces();
  if (!idPositif(idSupport)) return { ok: false, erreur: "Support invalide." };
  const { rows } = await db().query<{ idFormation: number | null; idProposition: number | null; nom: string; type: string; contenu: Buffer }>(
    `select id_formation::int as "idFormation", id_proposition::int as "idProposition", nom_fichier as nom, type_mime as type, contenu
       from public.formation_supports where id = $1`,
    [idSupport],
  );
  const s = rows[0];
  if (!s) return { ok: false, erreur: "Support introuvable." };
  if (s.idFormation) {
    if (!(await lireFiche(s.idFormation, a))) return { ok: false, erreur: "Support non autorisé." };
  } else {
    if (!s.idProposition || !(await lireProposition(s.idProposition, a))) return { ok: false, erreur: "Support non autorisé." };
  }
  return { ok: true, nom: s.nom, type: s.type, base64: s.contenu.toString("base64") };
}
