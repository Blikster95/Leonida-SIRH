"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { DATE_ISO, idPositif } from "@/core/outils";
import { lireAcces, lireExpertises, lireValideurManager, lireValideursRh } from "./droits";
import { lireFichiers } from "./fichier";
import { tracer } from "./historique";
import { notifier } from "./notifications";
import { lireParametresFormation } from "./parametres";
import { chercherDoublons, compterPropositionsEnCours, lireProposition, lirePropositionsARelancer } from "./propositions";
import { decimal, echec, prochaineReference, RefusMetier, texte, transaction } from "./transaction";
import {
  FORMATS_SUPPORT,
  LIBELLES_STATUT_PROPOSITION,
  STATUTS_PROPOSITION_MODIFIABLES,
  type EtatAction,
  type FormatSupport,
  type StatutProposition,
} from "./types";

/*
 * Propositions de modules e-learning par les salariés experts (F1-20 à F1-32, § 3.1 et § 3.2).
 * Chaque action relit le statut sous verrou, vérifie l'acteur (auteur, premier valideur, équipe formation),
 * interdit toute auto-validation (RG-04), exige un commentaire pour un refus ou un complément (RG-05) et trace
 * l'action. Les notifications partent après validation de la transaction.
 */

const CHEMIN = "/formation";
const lien = (id: number) => `/formation?onglet=propositions&proposition=${id}`;

type Verrou = { id: number; reference: string; titre: string; statut: StatutProposition; idAuteur: number; idValideur: number | null; complementEtape: "MANAGER" | "RH" | null; competence: string };
async function verrouiller(c: PoolClient, id: number): Promise<Verrou> {
  const { rows } = await c.query<Verrou>(
    `select id::int as id, reference, titre, statut, id_auteur as "idAuteur", id_valideur_manager as "idValideur",
            complement_etape as "complementEtape", competence
       from public.formation_propositions where id = $1 for update`,
    [id],
  );
  if (!rows[0]) throw new RefusMetier("Proposition introuvable.");
  return rows[0];
}

async function changerStatut(c: PoolClient, p: Verrou, statut: StatutProposition, auteur: number, action: string, commentaire: string | null, extra = "") {
  await c.query(`update public.formation_propositions set statut = $2, derniere_action_le = now(), updated_at = now() ${extra} where id = $1`, [p.id, statut]);
  await tracer({ objet: "PROPOSITION", idObjet: p.id, action, auteur, ancienne: LIBELLES_STATUT_PROPOSITION[p.statut], nouvelle: LIBELLES_STATUT_PROPOSITION[statut], commentaire }, c);
}

const idsRh = async (sauf: number) => (await lireValideursRh()).map((v) => v.id).filter((id) => id !== sauf);
const responsables = async () => (await lireValideursRh()).filter((v) => v.role === "RESPONSABLE").map((v) => v.id);

// --- Brouillon, envoi (F1-23, F1-24) ------------------------------------------------------------------
type Saisie = {
  competence: string;
  titre: string;
  objectifs: string;
  publicCible: string;
  prerequis: string;
  dureeMinutes: number | null;
  format: FormatSupport | null;
  plan: string;
  tempsPrepaEstime: number | null;
  evaluation: string;
  dateCible: string | null;
};

function lireSaisie(f: FormData): { s: Saisie; erreurs: Record<string, string> } {
  const erreurs: Record<string, string> = {};
  const duree = texte(f, "duree");
  const s: Saisie = {
    competence: texte(f, "competence").slice(0, 80),
    titre: texte(f, "titre").slice(0, 150),
    objectifs: texte(f, "objectifs").slice(0, 3000),
    publicCible: texte(f, "publicCible").slice(0, 1000),
    prerequis: texte(f, "prerequis").slice(0, 1000),
    dureeMinutes: duree ? Number(duree) : null,
    format: (FORMATS_SUPPORT as readonly string[]).includes(texte(f, "format")) ? (texte(f, "format") as FormatSupport) : null,
    plan: texte(f, "plan").slice(0, 4000),
    tempsPrepaEstime: decimal(texte(f, "tempsEstime")),
    evaluation: texte(f, "evaluation").slice(0, 3000),
    dateCible: texte(f, "dateCible") || null,
  };
  if (!s.competence) erreurs.competence = "Choisissez la compétence d’expertise.";
  if (s.titre.length < 3) erreurs.titre = "Titre obligatoire (3 caractères au moins).";
  if (s.dureeMinutes !== null && !(Number.isInteger(s.dureeMinutes) && s.dureeMinutes >= 5 && s.dureeMinutes <= 6000)) erreurs.duree = "Durée en minutes entre 5 et 6 000.";
  if (s.tempsPrepaEstime !== null && !(Number.isFinite(s.tempsPrepaEstime) && s.tempsPrepaEstime > 0 && s.tempsPrepaEstime <= 500)) erreurs.tempsEstime = "Temps de préparation entre 0,5 et 500 heures.";
  if (s.dateCible && !DATE_ISO.test(s.dateCible)) erreurs.dateCible = "Date invalide.";
  return { s, erreurs };
}

/** Champs obligatoires à l'envoi (F1-23). */
function manquants(s: Saisie): Record<string, string> {
  const e: Record<string, string> = {};
  if (!s.objectifs) e.objectifs = "Objectifs pédagogiques obligatoires.";
  if (!s.publicCible) e.publicCible = "Public cible obligatoire.";
  if (!s.dureeMinutes) e.duree = "Durée estimée obligatoire.";
  if (!s.format) e.format = "Format obligatoire.";
  if (!s.plan) e.plan = "Plan ou contenu prévu obligatoire.";
  if (!s.tempsPrepaEstime) e.tempsEstime = "Temps de préparation estimé obligatoire.";
  return e;
}

/**
 * Enregistre le brouillon (`intention=brouillon`) ou l'envoie (`intention=envoyer`). Le droit d'expert est relu à
 * chaque enregistrement d'une nouvelle proposition et à chaque envoi (RG-03), sauf une proposition déjà engagée
 * renvoyée après complément si le paramètre le prévoit.
 */
export async function enregistrerProposition(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const p = await lireParametresFormation();
  const id = texte(f, "id") ? idPositif(texte(f, "id")) : null;
  const envoyer = texte(f, "intention") === "envoyer";
  if (texte(f, "id") && !id) return echec("Proposition invalide.");
  const { s, erreurs } = lireSaisie(f);
  if (envoyer) Object.assign(erreurs, manquants(s), erreurs);
  if (Object.keys(erreurs).length) return echec(envoyer ? "Complétez les champs signalés avant l’envoi." : "Corrigez les champs signalés.", erreurs);

  const r = await transaction(async (c) => {
    const avant = id ? await verrouiller(c, id) : null;
    if (avant && avant.idAuteur !== a.utilisateur.id) throw new RefusMetier("Seul l’auteur modifie sa proposition.");
    if (avant && !STATUTS_PROPOSITION_MODIFIABLES.includes(avant.statut)) throw new RefusMetier("Cette proposition n’est plus modifiable.");
    const engagee = avant?.statut === "A_COMPLETER";

    // RG-03 : niveau relu en base, au palier expert, sur la compétence choisie.
    const expertises = await lireExpertises(a.utilisateur.id, p.palierExpert);
    const expertise = expertises.find((x) => x.competence === s.competence);
    if (!expertise && !(engagee && p.propositionMaintenue && avant?.competence === s.competence))
      throw new RefusMetier(`Vous devez avoir un niveau validé d’au moins ${p.palierExpert}/10 sur « ${s.competence} » pour proposer un module.`);
    if (engagee && avant && avant.competence !== s.competence) throw new RefusMetier("La compétence d’une proposition déjà envoyée ne change plus.");
    const niveau = expertise?.niveau ?? null;

    if (envoyer && !engagee && (await compterPropositionsEnCours(a.utilisateur.id, id)) >= p.maxPropositions)
      throw new RefusMetier(`Vous avez déjà ${p.maxPropositions} proposition(s) en cours : attendez la fin de l’une d’elles (RG-08).`);

    const valeurs = [s.competence, s.titre, s.objectifs, s.publicCible, s.prerequis, s.dureeMinutes, s.format, s.plan, s.tempsPrepaEstime, s.evaluation, s.dateCible];
    let cible = id;
    let reference = avant?.reference ?? "";
    if (!avant) {
      reference = await prochaineReference(c, "ELP", "formation_propositions");
      const { rows } = await c.query<{ id: number }>(
        `insert into public.formation_propositions (reference, id_auteur, niveau_atteste, competence, titre, objectifs, public_cible, prerequis,
           duree_minutes, format, plan, temps_prepa_estime, evaluation, date_cible)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) returning id::int as id`,
        [reference, a.utilisateur.id, niveau, ...valeurs],
      );
      cible = rows[0].id;
      await tracer({ objet: "PROPOSITION", idObjet: cible, action: "CREATION", auteur: a.utilisateur.id, nouvelle: `${reference} – ${s.titre}` }, c);
    } else {
      await c.query(
        `update public.formation_propositions set competence = $2, titre = $3, objectifs = $4, public_cible = $5, prerequis = $6, duree_minutes = $7,
                format = $8, plan = $9, temps_prepa_estime = $10, evaluation = $11, date_cible = $12,
                niveau_atteste = coalesce($13, niveau_atteste), updated_at = now() where id = $1`,
        [avant.id, ...valeurs, niveau],
      );
      if (!envoyer) await tracer({ objet: "PROPOSITION", idObjet: avant.id, action: "ENREGISTREMENT", auteur: a.utilisateur.id }, c);
    }

    if (!envoyer) return { ok: true as const, id: cible!, envoi: null, reference };
    const verrou = await verrouiller(c, cible!);
    // Après un complément demandé par les RH, la proposition revient directement aux RH.
    if (engagee && avant?.complementEtape === "RH") {
      await changerStatut(c, verrou, "VALIDEE_MANAGER", a.utilisateur.id, "SOUMISSION", "Compléments apportés", ", complement_etape = null");
      return { ok: true as const, id: cible!, envoi: { valideurs: await idsRh(a.utilisateur.id), etape: "RH" as const }, reference };
    }
    const valideur = await lireValideurManager(a.utilisateur.id);
    await changerStatut(c, verrou, "SOUMISE", a.utilisateur.id, "SOUMISSION", engagee ? "Compléments apportés" : null, `, complement_etape = null, id_valideur_manager = ${valideur ?? "null"}, soumise_le = coalesce(soumise_le, now())`);
    return { ok: true as const, id: cible!, envoi: { valideurs: valideur ? [valideur] : await idsRh(a.utilisateur.id), etape: valideur ? ("MANAGER" as const) : ("RH" as const) }, reference };
  });
  if (!r.ok) return r;

  const doublons = await chercherDoublons(s.titre, s.competence, r.id);
  const alerte = doublons.length ? ` Attention, contenu proche : ${doublons.join(", ")}.` : "";
  if (r.envoi) {
    await notifier(r.envoi.valideurs, "ORANGE", `Module e-learning à valider : ${s.titre}`, lien(r.id), `${a.utilisateur.prenom} ${nomPropre(a.utilisateur.nom)} propose le module « ${s.titre} » (${s.competence}). Merci de le valider, de demander un complément ou de le refuser.`);
  }
  revalidatePath(CHEMIN);
  if (!id) redirect(`${lien(r.id)}&envoi=${r.envoi ? "1" : "0"}`);
  return {
    ok: true,
    message: r.envoi
      ? `Proposition ${r.reference} envoyée : accusé de réception, elle est transmise ${r.envoi.etape === "MANAGER" ? "à votre manager" : "à l’équipe formation"}.${alerte}`
      : `Brouillon enregistré.${alerte}`,
  };
}

// --- Décisions (manager puis RH, contrôle du contenu) -------------------------------------------------
type Decision = "valider" | "completer" | "refuser" | "corriger" | "publier";

/**
 * Décision sur une proposition :
 *   - SOUMISE : premier valideur désigné, ou équipe formation s'il n'y en a pas (DG, manager absent) ;
 *   - VALIDEE_MANAGER : équipe formation (seconde validation, réalisation autorisée) ;
 *   - CONTENU_LIVRE : équipe formation (contrôle : correction demandée ou publication).
 */
export async function deciderProposition(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const id = idPositif(texte(f, "id"));
  const decision = texte(f, "decision") as Decision;
  const commentaire = texte(f, "commentaire").slice(0, 2000) || null;
  if (!id || !["valider", "completer", "refuser", "corriger", "publier"].includes(decision)) return echec("Décision invalide.");
  if (["completer", "refuser", "corriger"].includes(decision) && !commentaire) return echec("Un commentaire est obligatoire pour un refus, un complément ou une correction (RG-05).");

  const r = await transaction(async (c) => {
    const p = await verrouiller(c, id);
    if (p.idAuteur === a.utilisateur.id) throw new RefusMetier("Vous ne pouvez pas valider votre propre proposition (RG-04).");
    const etapeManager = p.statut === "SOUMISE";
    if (etapeManager) {
      const autorise = p.idValideur ? p.idValideur === a.utilisateur.id : a.gestion;
      if (!autorise) throw new RefusMetier("Cette proposition attend la validation d’une autre personne.");
      if (!["valider", "completer", "refuser"].includes(decision)) throw new RefusMetier("Décision impossible à cette étape.");
    } else if (p.statut === "VALIDEE_MANAGER") {
      if (!a.gestion) throw new RefusMetier("La seconde validation revient à l’équipe formation.");
      if (!["valider", "completer", "refuser"].includes(decision)) throw new RefusMetier("Décision impossible à cette étape.");
    } else if (p.statut === "CONTENU_LIVRE") {
      if (!a.gestion) throw new RefusMetier("Le contrôle du contenu revient à l’équipe formation.");
      if (!["corriger", "publier"].includes(decision)) throw new RefusMetier("Décision impossible à cette étape.");
    } else throw new RefusMetier(`Aucune décision attendue au statut « ${LIBELLES_STATUT_PROPOSITION[p.statut]} ».`);

    const colonne = etapeManager ? "commentaire_manager" : "commentaire_rh";
    const garder = commentaire ? `, ${colonne} = $3` : "";
    const exec = async (statut: StatutProposition, action: string, extra = "") => {
      await c.query(`update public.formation_propositions set statut = $2, derniere_action_le = now(), updated_at = now() ${garder} ${extra} where id = $1`, commentaire ? [p.id, statut, commentaire] : [p.id, statut]);
      await tracer({ objet: "PROPOSITION", idObjet: p.id, action, auteur: a.utilisateur.id, ancienne: LIBELLES_STATUT_PROPOSITION[p.statut], nouvelle: LIBELLES_STATUT_PROPOSITION[statut], commentaire }, c);
    };

    if (decision === "refuser") {
      await exec("REFUSEE", "REFUS");
      return { ok: true as const, p, message: "Proposition refusée ; l’auteur est informé avec votre commentaire." };
    }
    if (decision === "completer") {
      await exec("A_COMPLETER", "COMPLEMENT", `, complement_etape = '${etapeManager ? "MANAGER" : "RH"}'`);
      return { ok: true as const, p, message: "Complément demandé ; la proposition revient à l’auteur." };
    }
    if (decision === "corriger") {
      await exec("CONTENU_A_CORRIGER", "CORRECTION");
      return { ok: true as const, p, message: "Correction demandée ; le contenu revient à l’auteur." };
    }
    if (decision === "valider" && etapeManager) {
      await exec("VALIDEE_MANAGER", "VALIDATION_MANAGER", p.idValideur ? "" : `, id_valideur_manager = null`);
      return { ok: true as const, p, message: "Proposition validée ; elle est transmise à l’équipe formation." };
    }
    if (decision === "valider") {
      await exec("EN_REALISATION", "VALIDATION_RH");
      return { ok: true as const, p, message: "Réalisation autorisée : l’auteur peut déposer ses supports." };
    }
    // Publication (F1-30) : le module rejoint le catalogue avec le nom de l'auteur et le badge « Module interne ».
    const { rows: n } = await c.query<{ n: number }>("select count(*)::int as n from public.formation_supports where id_proposition = $1", [p.id]);
    if (!n[0].n) throw new RefusMetier("Aucun support déposé : publication impossible.");
    const { rows: src } = await c.query<{ objectifs: string; publicCible: string; prerequis: string; duree: number | null; niveau: number; famille: string; auteur: string }>(
      `select p.objectifs, p.public_cible as "publicCible", p.prerequis, p.duree_minutes as duree, p.niveau_atteste as niveau, k.famille,
              a.prenom || ' ' || initcap(a.nom) as auteur
         from public.formation_propositions p join public.formation_competences k using (competence)
         join public.collaborateurs a on a.id_collaborateur = p.id_auteur where p.id = $1`,
      [p.id],
    );
    const x = src[0];
    const reference = await prochaineReference(c, "FOR", "formation_formations");
    const { rows: cree } = await c.query<{ id: number }>(
      `insert into public.formation_formations (reference, intitule, id_theme, origine, modalite, id_langue, duree_heures, description, public_cible,
         prerequis, competences, niveau_cible, id_organisme, formateur, module_interne, id_auteur, cout_participant, statut, publiee_le,
         id_proposition, created_by)
       values ($1, $2, (select id from public.formation_listes where type = 'THEME' and libelle = $3 and actif),
               'INTERNE', 'ELEARNING', (select id from public.formation_listes where type = 'LANGUE' and libelle = 'Français'),
               $4, $5, $6, $7, array[$8::text], least(10, greatest(1, $9 - 2)),
               (select id from public.formation_listes where type = 'ORGANISME' and libelle = 'Leonida (interne)'),
               $10, true, $11, 0, 'PUBLIEE', now(), $12, $13) returning id::int as id`,
      [reference, p.titre, x.famille, x.duree ? Math.max(0.5, Math.round((x.duree / 60) * 2) / 2) : 1, x.objectifs, x.publicCible, x.prerequis, p.competence, x.niveau, x.auteur, p.idAuteur, p.id, a.utilisateur.id],
    );
    await c.query(
      `insert into public.formation_supports (id_formation, nom_fichier, type_mime, taille, contenu, id_auteur)
       select $2, nom_fichier, type_mime, taille, contenu, id_auteur from public.formation_supports where id_proposition = $1 order by id`,
      [p.id, cree[0].id],
    );
    await exec("PUBLIEE", "PUBLICATION", `, id_formation = ${cree[0].id}`);
    await tracer({ objet: "FORMATION", idObjet: cree[0].id, action: "CREATION", auteur: a.utilisateur.id, nouvelle: `${reference} – module interne issu de ${p.reference}` }, c);
    return { ok: true as const, p, message: `Module publié au catalogue (${reference}) avec le badge « Module interne ».`, idFormation: cree[0].id };
  });
  if (!r.ok) return r;

  // Notifications (périmètre : auteur, valideurs concernés).
  const p = r.p;
  const auteurNiveau = decision === "refuser" ? "ROUGE" : decision === "valider" || decision === "publier" ? "VERT" : "ORANGE";
  const messages: Record<Decision, string> = {
    valider: p.statut === "SOUMISE" ? `Proposition validée par le manager : ${p.titre}` : `Réalisation autorisée : ${p.titre}`,
    completer: `Complément demandé : ${p.titre}`,
    refuser: `Proposition refusée : ${p.titre}`,
    corriger: `Contenu à corriger : ${p.titre}`,
    publier: `Module publié : ${p.titre}`,
  };
  await notifier([p.idAuteur], auteurNiveau, messages[decision], lien(p.id), commentaire ? `Commentaire : ${commentaire}` : undefined);
  if (decision === "valider" && p.statut === "SOUMISE")
    await notifier(await idsRh(p.idAuteur), "ORANGE", `Module e-learning à valider (RH) : ${p.titre}`, lien(p.id), "Le manager a validé cette proposition : seconde validation attendue.");
  if (decision === "publier" && p.idValideur) await notifier([p.idValideur], "VERT", `Module publié : ${p.titre}`, `/formation?formation=${"idFormation" in r ? r.idFormation : ""}`);
  // CF-55 : le manager (premier valideur) est informé de chaque décision RH du circuit (autorisation, refus, complément, correction).
  else if (p.idValideur && p.idValideur !== a.utilisateur.id && p.statut !== "SOUMISE")
    await notifier([p.idValideur], auteurNiveau === "ROUGE" ? "ORANGE" : "VERT", `Pour information – ${messages[decision]}`.slice(0, 120), lien(p.id), commentaire ? `Décision RH. Commentaire : ${commentaire}` : "Décision de l’équipe formation sur une proposition que vous avez validée.");
  revalidatePath(CHEMIN);
  return { ok: true, message: r.message };
}

/** Retrait par l'auteur, à tout moment avant publication (hors refus). */
export async function retirerProposition(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const id = idPositif(texte(f, "id"));
  const commentaire = texte(f, "commentaire").slice(0, 1000) || null;
  if (!id) return echec("Proposition invalide.");
  const r = await transaction(async (c) => {
    const p = await verrouiller(c, id);
    if (p.idAuteur !== a.utilisateur.id) throw new RefusMetier("Seul l’auteur retire sa proposition.");
    if (["PUBLIEE", "REFUSEE", "RETIREE"].includes(p.statut)) throw new RefusMetier("Cette proposition ne peut plus être retirée.");
    await changerStatut(c, p, "RETIREE", a.utilisateur.id, "RETRAIT", commentaire);
    return { ok: true as const, message: "Proposition retirée.", p };
  });
  if (r.ok && r.p.statut !== "BROUILLON") await notifier(r.p.statut === "SOUMISE" && r.p.idValideur ? [r.p.idValideur] : await idsRh(a.utilisateur.id), "VERT", `Proposition retirée : ${r.p.titre}`, lien(r.p.id));
  revalidatePath(CHEMIN);
  return r.ok ? { ok: true, message: r.message } : r;
}

// --- Réalisation : supports, temps, livraison (F1-28, F1-29) ------------------------------------------
async function exigerAuteurEnRealisation(c: PoolClient, id: number, auteur: number) {
  const p = await verrouiller(c, id);
  if (p.idAuteur !== auteur) throw new RefusMetier("Seul l’auteur dépose les supports de sa proposition.");
  if (!["EN_REALISATION", "CONTENU_A_CORRIGER"].includes(p.statut)) throw new RefusMetier("Les supports se déposent pendant la réalisation.");
  return p;
}

export async function ajouterSupports(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const id = idPositif(texte(f, "id"));
  if (!id) return echec("Proposition invalide.");
  const p = await lireParametresFormation();
  const { fichiers, erreur } = await lireFichiers(f, { tailleMaxKo: p.pjTailleMaxKo, formats: p.pjFormats, maxFichiers: 5 });
  if (erreur) return echec(erreur);
  if (!fichiers.length) return echec("Choisissez au moins un fichier.");
  const r = await transaction(async (c) => {
    await exigerAuteurEnRealisation(c, id, a.utilisateur.id);
    const { rows } = await c.query<{ n: number }>("select count(*)::int as n from public.formation_supports where id_proposition = $1", [id]);
    if (rows[0].n + fichiers.length > 20) throw new RefusMetier("20 supports au maximum par module.");
    for (const x of fichiers)
      await c.query(
        "insert into public.formation_supports (id_proposition, nom_fichier, type_mime, taille, contenu, id_auteur) values ($1, $2, $3, $4, $5, $6)",
        [id, x.nom, x.type, x.contenu.length, x.contenu, a.utilisateur.id],
      );
    await c.query("update public.formation_propositions set derniere_action_le = now(), updated_at = now() where id = $1", [id]);
    await tracer({ objet: "PROPOSITION", idObjet: id, action: "SUPPORT_AJOUT", auteur: a.utilisateur.id, nouvelle: fichiers.map((x) => x.nom).join(", ") }, c);
    return { ok: true as const, message: fichiers.length > 1 ? `${fichiers.length} supports ajoutés.` : `« ${fichiers[0].nom} » ajouté.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

export async function supprimerSupport(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const idSupport = idPositif(texte(f, "support"));
  if (!idSupport) return echec("Support invalide.");
  const r = await transaction(async (c) => {
    const { rows } = await c.query<{ id: number; nom: string }>("select id_proposition::int as id, nom_fichier as nom from public.formation_supports where id = $1 and id_proposition is not null", [idSupport]);
    if (!rows[0]) throw new RefusMetier("Support introuvable.");
    await exigerAuteurEnRealisation(c, rows[0].id, a.utilisateur.id);
    await c.query("delete from public.formation_supports where id = $1", [idSupport]);
    await tracer({ objet: "PROPOSITION", idObjet: rows[0].id, action: "SUPPORT_SUPPRESSION", auteur: a.utilisateur.id, ancienne: rows[0].nom }, c);
    return { ok: true as const, message: `« ${rows[0].nom} » supprimé.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** Temps de création consommé (F1-28), saisi par l'auteur pendant la réalisation. */
export async function enregistrerTemps(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const id = idPositif(texte(f, "id"));
  const temps = decimal(texte(f, "temps"));
  const dateCible = texte(f, "dateCible") || null;
  if (!id) return echec("Proposition invalide.");
  if (temps === null || !Number.isFinite(temps) || temps < 0 || temps > 500) return echec("Temps consommé entre 0 et 500 heures.", { temps: "Temps consommé entre 0 et 500 heures." });
  if (dateCible && !DATE_ISO.test(dateCible)) return echec("Date cible invalide.", { dateCible: "Date invalide." });
  const r = await transaction(async (c) => {
    await exigerAuteurEnRealisation(c, id, a.utilisateur.id);
    const { rows } = await c.query<{ avant: number | null; cible: string | null }>("select temps_prepa_consomme::float8 as avant, date_cible::text as cible from public.formation_propositions where id = $1", [id]);
    await c.query("update public.formation_propositions set temps_prepa_consomme = $2, date_cible = $3, updated_at = now() where id = $1", [id, temps, dateCible]);
    if (rows[0].avant !== temps)
      await tracer({ objet: "PROPOSITION", idObjet: id, action: "TEMPS", auteur: a.utilisateur.id, ancienne: rows[0].avant === null ? "—" : `${rows[0].avant} h`, nouvelle: `${temps} h` }, c);
    if ((rows[0].cible ?? null) !== dateCible)
      await tracer({ objet: "PROPOSITION", idObjet: id, action: "DATE_CIBLE", auteur: a.utilisateur.id, ancienne: rows[0].cible ?? "—", nouvelle: dateCible ?? "—" }, c);
    return { ok: true as const, message: "Suivi de réalisation enregistré (temps consommé et date cible)." };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** Livraison du contenu pour contrôle RH (au moins un support). */
export async function livrerContenu(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const id = idPositif(texte(f, "id"));
  if (!id) return echec("Proposition invalide.");
  const params = await lireParametresFormation();
  const r = await transaction(async (c) => {
    const p = await exigerAuteurEnRealisation(c, id, a.utilisateur.id);
    const { rows } = await c.query<{ n: number }>("select count(*)::int as n from public.formation_supports where id_proposition = $1", [id]);
    if (!rows[0].n) throw new RefusMetier("Déposez au moins un support avant de livrer le contenu.");
    await changerStatut(c, p, "CONTENU_LIVRE", a.utilisateur.id, "LIVRAISON", null);
    return { ok: true as const, message: "Contenu livré : l’équipe formation va le contrôler.", p };
  });
  if (r.ok) {
    await notifier(await idsRh(a.utilisateur.id), "ORANGE", `Contenu livré à contrôler : ${r.p.titre}`, lien(r.p.id));
    // CF-55 : le manager est toujours informé de la livraison (pour avis si le contrôle manager est activé).
    if (r.p.idValideur) await notifier([r.p.idValideur], "VERT", `Contenu livré ${params.controleContenuManager ? "(pour avis)" : "(pour information)"} : ${r.p.titre}`, lien(r.p.id));
  }
  revalidatePath(CHEMIN);
  return r.ok ? { ok: true, message: r.message } : r;
}

/**
 * Relance (F1-26) : sans action après le délai paramétré (jours ouvrés), le valideur attendu et le responsable
 * formation sont notifiés, une fois par délai écoulé. Appelée à l'ouverture du module par l'équipe formation
 * (en attendant une tâche planifiée, À VALIDER).
 */
export async function relancerPropositions(): Promise<void> {
  const a = await lireAcces();
  if (!a.gestion) return;
  const enRetard = await lirePropositionsARelancer();
  if (!enRetard.length) return;
  const [rh, resp] = await Promise.all([lireValideursRh(), responsables()]);
  for (const p of enRetard) {
    const { rowCount } = await db().query("update public.formation_propositions set relance_le = now() where id = $1 and (relance_le is null or relance_le < now() - interval '1 hour')", [p.id]);
    if (!rowCount) continue;
    await tracer({ objet: "PROPOSITION", idObjet: p.id, action: "RELANCE", auteur: a.utilisateur.id, nouvelle: LIBELLES_STATUT_PROPOSITION[p.statut] });
    const attendus = p.idValideur ? [p.idValideur] : rh.map((v) => v.id);
    await notifier([...attendus, ...resp], "ROUGE", `Validation en retard : ${p.titre}`, lien(p.id), `La proposition ${p.reference} attend une action depuis plus du délai prévu (${LIBELLES_STATUT_PROPOSITION[p.statut]}).`);
  }
}

/** Contenu d'un support de proposition (auteur, valideur, équipe formation). */
export async function lireSupportProposition(idSupport: number): Promise<{ ok: true; nom: string; type: string; base64: string } | { ok: false; erreur: string }> {
  const a = await lireAcces();
  if (!idPositif(idSupport)) return { ok: false, erreur: "Support invalide." };
  const { rows } = await db().query<{ id: number; nom: string; type: string; contenu: Buffer }>(
    "select id_proposition::int as id, nom_fichier as nom, type_mime as type, contenu from public.formation_supports where id = $1 and id_proposition is not null",
    [idSupport],
  );
  if (!rows[0] || !(await lireProposition(rows[0].id, a))) return { ok: false, erreur: "Support introuvable ou non autorisé." };
  return { ok: true, nom: rows[0].nom, type: rows[0].type, base64: rows[0].contenu.toString("base64") };
}
