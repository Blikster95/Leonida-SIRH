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
    await suivreModule(a.utilisateur.id, s.idFormation, idSupport).catch((e) => console.error("Suivi e-learning non mis à jour :", e instanceof Error ? e.message : e));
  } else {
    if (!s.idProposition || !(await lireProposition(s.idProposition, a))) return { ok: false, erreur: "Support non autorisé." };
  }
  return { ok: true, nom: s.nom, type: s.type, base64: s.contenu.toString("base64") };
}

/**
 * BS-24 (F2-13) : à l'ouverture d'un support d'un module e-learning interne, la formation du salarié passe
 * automatiquement « En cours » ; une fois tous les supports ouverts, elle passe « Terminé » (présence enregistrée).
 */
async function suivreModule(idCollaborateur: number, idFormation: number, idSupport: number) {
  const { rows } = await db().query<{ id: number; statut: string; intitule: string; total: number }>(
    `select r.id::int as id, r.statut, r.intitule, (select count(*)::int from public.formation_supports s where s.id_formation = r.id_formation) as total
       from public.formation_realisations r join public.formation_formations f on f.id = r.id_formation
      where r.id_collaborateur = $1 and r.id_formation = $2 and f.module_interne and r.statut in ('PLANIFIE', 'EN_COURS') and not r.liste_attente
      order by r.id desc limit 1`,
    [idCollaborateur, idFormation],
  );
  const r = rows[0];
  if (!r) return;
  await db().query("insert into public.formation_supports_consultes (id_realisation, id_support) values ($1, $2) on conflict do nothing", [r.id, idSupport]);
  if (r.statut === "PLANIFIE") {
    await db().query("update public.formation_realisations set statut = 'EN_COURS', debut_le = coalesce(debut_le, now()), updated_at = now() where id = $1 and statut = 'PLANIFIE'", [r.id]);
    await tracer({ objet: "REALISATION", idObjet: r.id, action: "REALISATION_ETAT", auteur: idCollaborateur, ancienne: "PLANIFIE", nouvelle: "EN_COURS", commentaire: "Démarrage automatique : module ouvert" });
  }
  const { rows: vus } = await db().query<{ n: number }>("select count(*)::int as n from public.formation_supports_consultes where id_realisation = $1", [r.id]);
  if (r.total > 0 && vus[0].n >= r.total) {
    const { rowCount } = await db().query(
      "update public.formation_realisations set statut = 'TERMINE', termine_le = now(), presence = coalesce(presence, 'PRESENT'), updated_at = now() where id = $1 and statut = 'EN_COURS'",
      [r.id],
    );
    if (rowCount) {
      await tracer({ objet: "REALISATION", idObjet: r.id, action: "REALISATION_ETAT", auteur: idCollaborateur, ancienne: "EN_COURS", nouvelle: "TERMINE", commentaire: "Fin automatique : tous les supports du module ont été ouverts" });
      await notifier([idCollaborateur], "VERT", `Module terminé : ${r.intitule}`.slice(0, 120), "/formation?onglet=suivi", "Vous avez parcouru tous les supports de ce module : il est enregistré comme terminé.");
    }
  }
  revalidatePath(CHEMIN);
}
