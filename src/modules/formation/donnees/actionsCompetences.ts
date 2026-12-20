"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { PRESENT } from "@/core/auth/session";
import { idPositif } from "@/core/outils";
import { lireAcces, lireValideursRh, type AccesFormation } from "./droits";
import { lireHistoriqueNote, lireImpactCompetence, lireNotes } from "./competences";
import { fichierTableau, type Fichier } from "./export";
import { tracer, tracerConsultation } from "./historique";
import { notifier } from "./notifications";
import { lireParametresFormation } from "./parametres";
import { echec, RefusMetier, texte, transaction } from "./transaction";
import type { EtatAction } from "./types";
import { LIBELLES_SOURCE_OFFICIELLE, SOURCES_NOTE, type SourceNote, type StatutNote } from "./typesSuivi";
import { palier } from "./types";

/*
 * Lot 3 – Notes de compétences et référentiel.
 *   - RH (équipe formation, paramétrage) : modification rapide appliquée immédiatement, motif et source obligatoires (F3-12).
 *   - Manager : propose une note pour ses N-1 ; sa proposition vaut première validation, puis validation RH (F3-14).
 *   - Personne ne note ses propres compétences (pas d'auto-évaluation dans ce lot).
 * Chaque note officielle est historisée (retour arrière possible, F3-17). Une perte exceptionnelle du niveau Expert
 * abandonne les modules e-learning en cours de l'intéressé sur cette compétence ; un module publié reste en ligne.
 */

const CHEMIN = "/formation";
const lienCompetences = "/formation?onglet=competences";
const estRh = (a: AccesFormation) => a.parametrage || a.gestion;

/** Applique une note officielle (historique, perte du niveau Expert). Renvoie le nombre de modules abandonnés. */
async function appliquerNote(
  c: PoolClient,
  x: { collab: number; competence: string; nouvelle: number; source: string; motif: string; auteur: number; valideurs: string | null; idDemande: number | null },
): Promise<{ ancienne: number | null; abandons: string[] }> {
  const { rows } = await c.query<{ niveau: number }>(
    "select niveau from public.formation_niveaux where id_collaborateur = $1 and competence = $2 and valide for update",
    [x.collab, x.competence],
  );
  const ancienne = rows[0]?.niveau ?? null;
  await c.query(
    `insert into public.formation_niveaux (id_collaborateur, competence, niveau, valide, source, valide_le, motif, id_auteur)
     values ($1, $2, $3, true, $4, now(), $5, $6)
     on conflict (id_collaborateur, competence) do update set niveau = excluded.niveau, valide = true, source = excluded.source,
            valide_le = now(), motif = excluded.motif, id_auteur = excluded.id_auteur`,
    [x.collab, x.competence, x.nouvelle, x.source, x.motif, x.auteur],
  );
  await c.query(
    `insert into public.formation_notes_historique (id_collaborateur, competence, ancienne, nouvelle, source, motif, id_auteur, valideurs, id_demande)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [x.collab, x.competence, ancienne, x.nouvelle, x.source, x.motif, x.auteur, x.valideurs, x.idDemande],
  );
  const p = await lireParametresFormation();
  const abandons: string[] = [];
  if (ancienne !== null && ancienne >= p.palierExpert && x.nouvelle < p.palierExpert) {
    const { rows: retirees } = await c.query<{ id: number; titre: string; statut: string }>(
      `update public.formation_propositions set statut = 'RETIREE', updated_at = now()
        where id_auteur = $1 and competence = $2
          and statut in ('BROUILLON', 'SOUMISE', 'VALIDEE_MANAGER', 'EN_REALISATION', 'CONTENU_LIVRE', 'A_COMPLETER', 'CONTENU_A_CORRIGER')
        returning id::int as id, titre, statut`,
      [x.collab, x.competence],
    );
    for (const r of retirees) {
      await tracer({ objet: "PROPOSITION", idObjet: r.id, action: "RETRAIT", auteur: x.auteur, nouvelle: "RETIREE", commentaire: `Perte du niveau Expert en ${x.competence} (${ancienne} → ${x.nouvelle})` }, c);
      abandons.push(r.titre);
    }
  }
  return { ancienne, abandons };
}

async function notifierAbandons(collab: number, competence: string, abandons: string[]) {
  if (!abandons.length) return;
  const rh = (await lireValideursRh()).map((v) => v.id);
  await notifier([collab, ...rh], "ORANGE", `Module e-learning abandonné : ${competence}`.slice(0, 120), "/formation?onglet=propositions", `Le niveau Expert en ${competence} n’est plus atteint : ${abandons.map((t) => `« ${t} »`).join(", ")} ${abandons.length > 1 ? "sont abandonnés" : "est abandonné"}. Les modules déjà publiés restent en ligne.`);
}

type Cible = { id: number; prenom: string; nom: string; manager: number | null };
async function lireCible(id: number): Promise<Cible | null> {
  const { rows } = await db().query<Cible>(`select c.id_collaborateur as id, c.prenom, c.nom, c.id_manager as manager from public.collaborateurs c where c.id_collaborateur = $1 and ${PRESENT}`, [id]);
  return rows[0] ?? null;
}

const lireNoteSaisie = (f: FormData) => {
  const n = Number(texte(f, "note"));
  return Number.isInteger(n) && n >= 1 && n <= 10 ? n : null;
};

/** Saisie d'une note : appliquée directement (RH) ou proposée à la validation RH (manager). */
export async function enregistrerNote(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const collab = idPositif(texte(f, "collaborateur"));
  const competence = texte(f, "competence");
  const nouvelle = lireNoteSaisie(f);
  const source = texte(f, "source") as SourceNote;
  const motif = texte(f, "motif").slice(0, 500);
  const commentaire = texte(f, "commentaire").slice(0, 1000) || null;
  const erreurs: Record<string, string> = {};
  if (!collab) erreurs.collaborateur = "Choisissez un salarié.";
  if (!competence) erreurs.competence = "Choisissez une compétence.";
  if (nouvelle === null) erreurs.note = "Note entière de 1 à 10.";
  if (!(source in SOURCES_NOTE)) erreurs.source = "Choisissez la source.";
  if (motif.length < 3) erreurs.motif = "Motif obligatoire (3 caractères minimum).";
  if (Object.keys(erreurs).length) return echec("La note n’est pas complète.", erreurs);
  if (collab === a.utilisateur.id) return echec("Vous ne pouvez pas noter vos propres compétences.");
  const cible = await lireCible(collab!);
  if (!cible) return echec("Salarié introuvable ou sorti.");
  const rh = estRh(a);
  if (!rh && !(a.manager && cible.manager === a.utilisateur.id)) return echec("Ce salarié n’est pas dans votre périmètre.");
  const { rowCount } = await db().query("select 1 from public.formation_competences where competence = $1 and actif", [competence]);
  if (!rowCount) return echec("Compétence inconnue ou archivée.", { competence: "Compétence inconnue ou archivée." });

  const r = await transaction(async (c) => {
    const { rows: officielle } = await c.query<{ niveau: number }>("select niveau from public.formation_niveaux where id_collaborateur = $1 and competence = $2 and valide", [collab, competence]);
    const ancienne = officielle[0]?.niveau ?? null;
    if (ancienne === nouvelle) throw new RefusMetier("La note proposée est identique à la note en vigueur.");
    // Une modification RH remplace une éventuelle proposition en cours ; un manager ne peut en avoir qu'une à la fois.
    const { rows: enCours } = await c.query<{ id: number; auteur: number }>(
      "select id::int as id, id_auteur as auteur from public.formation_notes_demandes where id_collaborateur = $1 and competence = $2 and statut in ('EN_ATTENTE_MANAGER', 'EN_ATTENTE_RH', 'A_COMPLETER') for update",
      [collab, competence],
    );
    if (enCours[0] && !rh) throw new RefusMetier("Une proposition est déjà en cours pour cette compétence.");
    if (enCours[0]) await c.query("update public.formation_notes_demandes set statut = 'ANNULEE', updated_at = now(), commentaire_validation = 'Remplacée par une modification RH' where id = $1", [enCours[0].id]);
    const statut: StatutNote = rh ? "VALIDEE" : "EN_ATTENTE_RH";
    const { rows } = await c.query<{ id: number }>(
      `insert into public.formation_notes_demandes (id_collaborateur, competence, ancienne, nouvelle, source, motif, commentaire, statut, id_auteur,
              id_valideur_manager, valide_manager_par, valide_manager_le, valide_rh_par, valide_rh_le)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::int, $10::int, case when $10::int is not null then now() end, $11::int, case when $11::int is not null then now() end)
       returning id::int as id`,
      [collab, competence, ancienne, nouvelle, source, motif, commentaire, statut, a.utilisateur.id, rh ? null : a.utilisateur.id, rh ? a.utilisateur.id : null],
    );
    await tracer({ objet: "NOTE", idObjet: rows[0].id, action: rh ? "NOTE_VALIDATION" : "NOTE_PROPOSITION", auteur: a.utilisateur.id, ancienne: ancienne === null ? null : String(ancienne), nouvelle: String(nouvelle), commentaire: `${competence} – ${motif}` }, c);
    const res = rh
      ? await appliquerNote(c, { collab: collab!, competence, nouvelle: nouvelle!, source, motif, auteur: a.utilisateur.id, valideurs: `${a.utilisateur.prenom} ${nomPropre(a.utilisateur.nom)} (RH)`, idDemande: rows[0].id })
      : { ancienne, abandons: [] as string[] };
    return { ok: true as const, res };
  });
  if (!r.ok) return r;
  const nomCible = `${cible.prenom} ${nomPropre(cible.nom)}`;
  if (!rh) {
    const valideurs = (await lireValideursRh()).map((v) => v.id);
    await notifier(valideurs, "ORANGE", `Note à valider : ${nomCible}`.slice(0, 120), `${lienCompetences}&vue=validations`, `${a.utilisateur.prenom} ${nomPropre(a.utilisateur.nom)} propose ${nouvelle}/10 en ${competence} pour ${nomCible}. Motif : ${motif}`);
  }
  await notifierAbandons(collab!, competence, r.res.abandons);
  revalidatePath(CHEMIN);
  return {
    ok: true,
    message: rh
      ? `Note appliquée : ${competence} ${r.res.ancienne ?? "—"} → ${nouvelle} (${palier(nouvelle!)}).${r.res.abandons.length ? ` ${r.res.abandons.length} module(s) e-learning en cours abandonné(s) (perte du niveau Expert).` : ""}`
      : "Proposition envoyée à la validation RH. La note en vigueur reste inchangée d’ici là.",
  };
}

/** Décision RH (ou manager désigné) sur une proposition : VALIDER, COMPLEMENT ou REFUSER (commentaire obligatoire). */
export async function deciderNote(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const id = idPositif(texte(f, "demande"));
  const decision = texte(f, "decision");
  const commentaire = texte(f, "commentaire").slice(0, 1000) || null;
  if (!id || !["VALIDER", "COMPLEMENT", "REFUSER"].includes(decision)) return echec("Décision invalide.");
  if (decision !== "VALIDER" && (!commentaire || commentaire.length < 5)) return echec("Commentaire obligatoire pour refuser ou demander un complément.", { commentaire: "Commentaire obligatoire (5 caractères minimum)." });
  const r = await transaction(async (c) => {
    const { rows } = await c.query<{ collab: number; competence: string; nouvelle: number; source: string; motif: string; statut: StatutNote; auteur: number; valideur: number | null; vmPar: number | null }>(
      `select id_collaborateur as collab, competence, nouvelle, source, motif, statut, id_auteur as auteur, id_valideur_manager as valideur, valide_manager_par as "vmPar"
         from public.formation_notes_demandes where id = $1 for update`,
      [id],
    );
    const d = rows[0];
    if (!d) throw new RefusMetier("Proposition introuvable.");
    if (d.collab === a.utilisateur.id) throw new RefusMetier("Vous ne pouvez pas valider une note qui vous concerne.");
    const etapeManager = d.statut === "EN_ATTENTE_MANAGER" && d.valideur === a.utilisateur.id;
    const etapeRh = d.statut === "EN_ATTENTE_RH" && estRh(a);
    if (!etapeManager && !etapeRh) throw new RefusMetier("Cette proposition n’est pas à votre validation (ou a déjà été traitée).");
    const nouveau: StatutNote = decision === "REFUSER" ? "REFUSEE" : decision === "COMPLEMENT" ? "A_COMPLETER" : etapeManager ? "EN_ATTENTE_RH" : "VALIDEE";
    await c.query(
      `update public.formation_notes_demandes set statut = $2, commentaire_validation = coalesce($3, commentaire_validation), updated_at = now(),
              valide_manager_par = case when $4 then $5 else valide_manager_par end, valide_manager_le = case when $4 then now() else valide_manager_le end,
              valide_rh_par = case when $6 then $5 else valide_rh_par end, valide_rh_le = case when $6 then now() else valide_rh_le end
        where id = $1`,
      [id, nouveau, commentaire, etapeManager && decision === "VALIDER", a.utilisateur.id, nouveau === "VALIDEE"],
    );
    const action = { REFUSEE: "NOTE_REFUS", A_COMPLETER: "NOTE_COMPLEMENT", EN_ATTENTE_RH: "NOTE_VALIDATION", VALIDEE: "NOTE_VALIDATION" }[nouveau as string]!;
    await tracer({ objet: "NOTE", idObjet: id, action, auteur: a.utilisateur.id, nouvelle: nouveau, commentaire }, c);
    let abandons: string[] = [];
    if (nouveau === "VALIDEE") {
      const { rows: noms } = await c.query<{ n: string }>(
        "select string_agg(c.prenom || ' ' || initcap(c.nom), ', ') as n from public.collaborateurs c where c.id_collaborateur in ($1, $2)",
        [d.vmPar ?? d.auteur, a.utilisateur.id],
      );
      abandons = (await appliquerNote(c, { collab: d.collab, competence: d.competence, nouvelle: d.nouvelle, source: d.source, motif: d.motif, auteur: d.auteur, valideurs: noms[0]?.n ?? null, idDemande: id })).abandons;
    }
    return { ok: true as const, d, nouveau, abandons };
  });
  if (!r.ok) return r;
  await notifier([r.d.auteur], r.nouveau === "REFUSEE" ? "ROUGE" : r.nouveau === "A_COMPLETER" ? "ORANGE" : "VERT", `Note ${r.d.competence} : ${r.nouveau === "VALIDEE" ? "validée" : r.nouveau === "REFUSEE" ? "refusée" : r.nouveau === "A_COMPLETER" ? "à compléter" : "transmise aux RH"}`.slice(0, 120), `${lienCompetences}&vue=validations`, commentaire ?? undefined);
  await notifierAbandons(r.d.collab, r.d.competence, r.abandons);
  revalidatePath(CHEMIN);
  return { ok: true, message: r.nouveau === "VALIDEE" ? "Note validée et appliquée." : r.nouveau === "REFUSEE" ? "Proposition refusée." : r.nouveau === "A_COMPLETER" ? "Complément demandé à l’auteur." : "Validée, transmise aux RH." };
}

/** L'auteur complète (nouvelle note, motif) ou annule sa proposition. */
export async function completerNote(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const id = idPositif(texte(f, "demande"));
  const annuler = texte(f, "envoi") === "annuler";
  const nouvelle = lireNoteSaisie(f);
  const motif = texte(f, "motif").slice(0, 500);
  if (!id) return echec("Proposition invalide.");
  if (!annuler && (nouvelle === null || motif.length < 3)) return echec("Note (1 à 10) et motif obligatoires.", { ...(nouvelle === null ? { note: "Note entière de 1 à 10." } : {}), ...(motif.length < 3 ? { motif: "Motif obligatoire." } : {}) });
  const r = await transaction(async (c) => {
    const { rows } = await c.query<{ statut: StatutNote }>("select statut from public.formation_notes_demandes where id = $1 and id_auteur = $2 for update", [id, a.utilisateur.id]);
    if (!rows[0] || !["EN_ATTENTE_MANAGER", "EN_ATTENTE_RH", "A_COMPLETER"].includes(rows[0].statut)) throw new RefusMetier("Cette proposition n’est plus modifiable.");
    if (annuler) await c.query("update public.formation_notes_demandes set statut = 'ANNULEE', updated_at = now() where id = $1", [id]);
    else {
      if (rows[0].statut !== "A_COMPLETER") throw new RefusMetier("Seule une proposition « À compléter » peut être modifiée.");
      await c.query("update public.formation_notes_demandes set nouvelle = $2, motif = $3, statut = 'EN_ATTENTE_RH', updated_at = now() where id = $1", [id, nouvelle, motif]);
    }
    await tracer({ objet: "NOTE", idObjet: id, action: annuler ? "NOTE_REFUS" : "NOTE_PROPOSITION", auteur: a.utilisateur.id, nouvelle: annuler ? "ANNULEE" : String(nouvelle) }, c);
    return { ok: true as const, message: annuler ? "Proposition annulée." : "Proposition complétée et renvoyée aux RH." };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** Retour à une note antérieure (RH, F3-17) : réapplique la valeur d'une ligne d'historique, avec motif. */
export async function revenirNote(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  if (!estRh(a)) return echec("Retour arrière réservé aux RH.");
  const idHisto = idPositif(texte(f, "historique"));
  const motif = texte(f, "motif").slice(0, 500);
  if (!idHisto) return echec("Version invalide.");
  if (motif.length < 3) return echec("Motif obligatoire.", { motif: "Motif obligatoire (3 caractères minimum)." });
  const r = await transaction(async (c) => {
    const { rows } = await c.query<{ collab: number; competence: string; valeur: number | null }>(
      "select id_collaborateur as collab, competence, nouvelle as valeur from public.formation_notes_historique where id = $1",
      [idHisto],
    );
    const h = rows[0];
    if (!h || h.valeur === null) throw new RefusMetier("Version introuvable.");
    if (h.collab === a.utilisateur.id) throw new RefusMetier("Vous ne pouvez pas modifier vos propres notes.");
    const res = await appliquerNote(c, { collab: h.collab, competence: h.competence, nouvelle: h.valeur, source: "RETOUR_ARRIERE", motif, auteur: a.utilisateur.id, valideurs: `${a.utilisateur.prenom} ${nomPropre(a.utilisateur.nom)} (RH)`, idDemande: null });
    await tracer({ objet: "NOTE", idObjet: idHisto, action: "NOTE_RETOUR", auteur: a.utilisateur.id, ancienne: String(res.ancienne ?? ""), nouvelle: String(h.valeur), commentaire: `${h.competence} – ${motif}` }, c);
    return { ok: true as const, h, res };
  });
  if (!r.ok) return r;
  await notifierAbandons(r.h.collab, r.h.competence, r.res.abandons);
  revalidatePath(CHEMIN);
  return { ok: true, message: `Note rétablie à ${r.h.valeur}/10.` };
}

// --- Référentiel (F3-01 à F3-08) ------------------------------------------------------------------------
async function exigerReferentiel() {
  const a = await lireAcces();
  if (!a.parametrage) throw new RefusMetier("Référentiel réservé au service formation.");
  return a;
}

/** Ajoute ou modifie une compétence (renommage propagé aux notes, besoins, propositions et formations). */
export async function enregistrerCompetence(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const ancien = texte(f, "ancien") || null;
  const competence = texte(f, "competence").slice(0, 80);
  const famille = texte(f, "famille");
  const definition = texte(f, "definition").slice(0, 1000);
  const erreurs: Record<string, string> = {};
  if (competence.length < 2) erreurs.competence = "Libellé obligatoire (2 caractères minimum).";
  if (!famille) erreurs.famille = "Choisissez une famille.";
  if (Object.keys(erreurs).length) return echec("La compétence n’est pas complète.", erreurs);
  const r = await transaction(async (c) => {
    const a = await exigerReferentiel();
    const { rowCount: fam } = await c.query("select 1 from public.formation_familles where libelle = $1 and actif", [famille]);
    if (!fam) throw new RefusMetier("Famille inconnue ou archivée.");
    const { rows: doublon } = await c.query("select 1 from public.formation_competences where lower(competence) = lower($1) and competence is distinct from $2", [competence, ancien]);
    if (doublon.length) throw new RefusMetier("Cette compétence existe déjà (utilisez la fusion pour regrouper deux libellés).");
    if (ancien) {
      const { rowCount } = await c.query("update public.formation_competences set competence = $2, famille = $3, definition = $4, modifiee_le = now() where competence = $1", [ancien, competence, famille, definition]);
      if (!rowCount) throw new RefusMetier("Compétence introuvable.");
      if (ancien !== competence) {
        await c.query("update public.formation_formations set competences = array_replace(competences, $1, $2) where $1 = any(competences)", [ancien, competence]);
        await c.query("update public.formation_notes_historique set competence = $2 where competence = $1", [ancien, competence]);
      }
    } else await c.query("insert into public.formation_competences (competence, famille, definition) values ($1, $2, $3)", [competence, famille, definition]);
    await tracer({ objet: "COMPETENCE", idObjet: 0, action: ancien ? "COMPETENCE_MODIFICATION" : "COMPETENCE_AJOUT", auteur: a.utilisateur.id, ancienne: ancien, nouvelle: `${competence} (${famille})` }, c);
    return { ok: true as const, message: ancien ? "Compétence modifiée." : "Compétence ajoutée au référentiel." };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** Archive ou réactive une compétence : archivée, elle disparaît des saisies mais son historique est conservé. */
export async function basculerCompetence(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const competence = texte(f, "competence");
  const r = await transaction(async (c) => {
    const a = await exigerReferentiel();
    const { rows } = await c.query<{ actif: boolean }>("update public.formation_competences set actif = not actif, modifiee_le = now() where competence = $1 and fusionnee_dans is null returning actif", [competence]);
    if (!rows[0]) throw new RefusMetier("Compétence introuvable (ou fusionnée).");
    await tracer({ objet: "COMPETENCE", idObjet: 0, action: rows[0].actif ? "COMPETENCE_REACTIVATION" : "COMPETENCE_ARCHIVAGE", auteur: a.utilisateur.id, nouvelle: competence }, c);
    return { ok: true as const, message: rows[0].actif ? "Compétence réactivée." : "Compétence archivée (notes conservées dans l’historique)." };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** Fusionne une compétence dans une autre après contrôle d'impact (F3-06) : la meilleure note validée est conservée. */
export async function fusionnerCompetences(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const source = texte(f, "source");
  const cible = texte(f, "cible");
  if (!source || !cible || source === cible) return echec("Choisissez deux compétences différentes.", { cible: "Compétence cible différente de la source." });
  const impact = await lireImpactCompetence(source);
  const r = await transaction(async (c) => {
    const a = await exigerReferentiel();
    const { rows } = await c.query<{ competence: string }>("select competence from public.formation_competences where competence in ($1, $2) and actif and fusionnee_dans is null", [source, cible]);
    if (rows.length !== 2) throw new RefusMetier("Les deux compétences doivent être actives.");
    // Notes : on garde la meilleure note validée de chaque salarié, tracée dans l'historique de la cible.
    await c.query(
      `insert into public.formation_niveaux (id_collaborateur, competence, niveau, valide, source, valide_le, motif, id_auteur)
       select id_collaborateur, $2, niveau, true, 'CORRECTION', now(), 'Fusion de « ' || $1 || ' »', $3 from public.formation_niveaux where competence = $1 and valide
       on conflict (id_collaborateur, competence) do update set niveau = greatest(formation_niveaux.niveau, excluded.niveau), valide_le = now()`,
      [source, cible, a.utilisateur.id],
    );
    await c.query(
      `insert into public.formation_notes_historique (id_collaborateur, competence, ancienne, nouvelle, source, motif, id_auteur)
       select id_collaborateur, $2, null, niveau, 'CORRECTION', 'Fusion de « ' || $1 || ' »', $3 from public.formation_niveaux where competence = $1 and valide`,
      [source, cible, a.utilisateur.id],
    );
    await c.query("delete from public.formation_niveaux where competence = $1", [source]);
    await c.query("update public.formation_notes_demandes set statut = 'ANNULEE', updated_at = now(), commentaire_validation = 'Compétence fusionnée' where competence = $1 and statut in ('EN_ATTENTE_MANAGER', 'EN_ATTENTE_RH', 'A_COMPLETER')", [source]);
    await c.query("update public.formation_formations set competences = array(select distinct unnest(array_replace(competences, $1, $2))) where $1 = any(competences)", [source, cible]);
    await c.query("update public.formation_besoins set competence = $2 where competence = $1", [source, cible]);
    await c.query("update public.formation_propositions set competence = $2 where competence = $1", [source, cible]);
    await c.query("update public.formation_competences set actif = false, fusionnee_dans = $2, modifiee_le = now() where competence = $1", [source, cible]);
    await tracer({ objet: "COMPETENCE", idObjet: 0, action: "COMPETENCE_FUSION", auteur: a.utilisateur.id, ancienne: source, nouvelle: cible, commentaire: `${impact.notes} note(s), ${impact.formations} formation(s), ${impact.besoins} besoin(s), ${impact.propositions} proposition(s) rattachés` }, c);
    return { ok: true as const, message: `« ${source} » fusionnée dans « ${cible} » : ${impact.notes} note(s) et ${impact.formations} formation(s) reportées.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** Ajoute, renomme ou archive une famille (une famille archivée ne doit plus porter de compétence active). */
export async function enregistrerFamille(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const ancien = texte(f, "ancien") || null;
  const libelle = texte(f, "libelle").slice(0, 80);
  const archiver = texte(f, "envoi") === "archiver";
  const ordre = Number(texte(f, "ordre") || "0");
  if (!archiver && libelle.length < 2) return echec("Libellé obligatoire.", { libelle: "Libellé obligatoire (2 caractères minimum)." });
  const r = await transaction(async (c) => {
    const a = await exigerReferentiel();
    if (archiver) {
      const { rows } = await c.query<{ n: number }>("select count(*)::int as n from public.formation_competences where famille = $1 and actif", [ancien]);
      if (rows[0].n) throw new RefusMetier(`Cette famille porte encore ${rows[0].n} compétence(s) active(s) : rattachez-les ailleurs avant de l’archiver.`);
      await c.query("update public.formation_familles set actif = not actif where libelle = $1", [ancien]);
    } else if (ancien) await c.query("update public.formation_familles set libelle = $2, ordre = $3 where libelle = $1", [ancien, libelle, Number.isInteger(ordre) ? ordre : 0]);
    else await c.query("insert into public.formation_familles (libelle, ordre) values ($1, $2) on conflict (libelle) do nothing", [libelle, Number.isInteger(ordre) ? ordre : 0]);
    await tracer({ objet: "FAMILLE", idObjet: 0, action: ancien ? "FAMILLE_MODIFICATION" : "FAMILLE_AJOUT", auteur: a.utilisateur.id, ancienne: ancien, nouvelle: archiver ? "Archivage / réactivation" : libelle }, c);
    return { ok: true as const, message: archiver ? "Statut de la famille modifié." : ancien ? "Famille modifiée." : "Famille ajoutée." };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** Export du tableau salariés × compétences du périmètre (notes validées). */
export async function exporterNotes(format: "xlsx" | "csv"): Promise<Fichier> {
  const a = await lireAcces();
  const lignes = (await lireNotes(a)).filter((l) => l.note !== null);
  const entetes = ["Salarié", "Service", "Manager", "Contrat", "Famille", "Compétence", "Note /10", "Palier", "Date", "Source"];
  const data = lignes.map((l) => [l.salarie, l.service, l.manager ?? "", l.contrat, l.famille, l.competence, l.note, palier(l.note!), l.dateNote?.slice(0, 10) ?? "", LIBELLES_SOURCE_OFFICIELLE[l.source ?? ""] ?? l.source ?? ""]);
  await tracer({ objet: "EXPORT", idObjet: a.utilisateur.id, action: "EXPORT_SUIVI", auteur: a.utilisateur.id, nouvelle: `Compétences ${format.toUpperCase()} : ${data.length}` });
  return fichierTableau("competences", "Compétences", entetes, data, format);
}


/** Historique d'une note pour le tiroir d'édition (soi-même, ses N-1, ou tous pour les RH). */
export async function chargerHistoriqueNote(idCollaborateur: number, competence: string) {
  const a = await lireAcces();
  const id = idPositif(idCollaborateur);
  if (!id || typeof competence !== "string") return { ok: false as const, erreur: "Paramètres invalides." };
  if (!estRh(a) && id !== a.utilisateur.id) {
    const cible = await lireCible(id);
    if (!cible || cible.manager !== a.utilisateur.id) return { ok: false as const, erreur: "Hors de votre périmètre." };
  }
  await tracerConsultation({ auteur: a.utilisateur.id, idSalaries: [id], action: "CONSULTATION_NOTES", detail: `Historique de la note : ${competence.slice(0, 100)}` });
  return { ok: true as const, points: await lireHistoriqueNote(id, competence) };
}
