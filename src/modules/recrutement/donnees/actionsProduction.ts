"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { exigerProduction, type AccesRecrutement } from "./droits";
import { lireExport, type FiltresCooptations } from "./cooptations";
import { tracer } from "./historique";
import { alerterRecrutementCloture } from "./notifications";
import {
  estArchivee,
  LIBELLES_STATUT,
  LIBELLES_STATUT_OFFRE,
  STATUTS_COOPTATION,
  STATUTS_OFFRE,
  type EtatAction,
  type LigneExport,
  type StatutCooptation,
  type StatutOffre,
} from "./types";

/*
 * Actions de l'écran production (profil recrutement). Chacune revérifie le profil et le périmètre
 * (portefeuille éventuel) côté serveur et trace l'action (auteur, date, ancienne / nouvelle valeur, commentaire).
 * Le salarié à l'origine ne reçoit aucun statut (recette C-35) : à la clôture, « Recrutement clôturé » et le message du RH.
 */

const CHEMIN = "/recrutement";
const MAX_TEXTE = 2000;
const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;

const texte = (f: FormData, cle: string) => String(f.get(cle) ?? "").trim();
const lireId = (v: unknown) => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};
const aujourdhuiParis = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
const echec = (erreur: string): EtatAction => ({ ok: false, erreur });

/** Refus attendu (règle de gestion) : son message est montré tel quel. */
class RefusMetier extends Error {}

/** Exécute `travail` dans une transaction ; toute erreur inattendue est journalisée et renvoyée proprement. */
async function transaction<T>(travail: (c: PoolClient) => Promise<T>): Promise<T | EtatAction> {
  const client = await db().connect();
  try {
    await client.query("begin");
    const r = await travail(client);
    await client.query("commit");
    return r;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    if (e instanceof RefusMetier) return echec(e.message);
    console.error("Action Recrutement impossible :", e instanceof Error ? e.message : e);
    return echec("L’opération n’a pas pu être enregistrée. Réessayez dans un instant.");
  } finally {
    client.release();
  }
}

type OffreVerrouillee = {
  id: number;
  intitule: string;
  statut: StatutOffre;
  ouverte: boolean;
  debut: string | null;
  fin: string | null;
  idCharge: number | null;
  idManager: number | null;
  posteManager: boolean;
};

async function verrouillerOffre(c: PoolClient, id: number, a: AccesRecrutement): Promise<OffreVerrouillee> {
  const { rows } = await c.query<OffreVerrouillee>(
    `select id::int as id, intitule, statut, ouverte_cooptation as ouverte, cooptation_debut::text as debut,
            cooptation_fin::text as fin, id_charge_recrutement as "idCharge", id_manager as "idManager",
            poste_manager as "posteManager"
       from public.recrutement_offres where id = $1 and ($2::int is null or id_charge_recrutement = $2) for update`,
    [id, a.idPortefeuille],
  );
  if (!rows[0]) throw new RefusMetier("Offre introuvable ou hors de votre portefeuille.");
  return rows[0];
}

type CooptationVerrouillee = {
  id: number;
  idOffre: number;
  intituleOffre: string;
  idCoopteur: number;
  prenom: string;
  nom: string;
  email: string;
  cleNom: string;
  telephone: string | null;
  linkedin: string | null;
  statut: StatutCooptation;
  evaluation: string | null;
  idCandidature: number | null;
  anonymisee: boolean;
};

async function verrouillerCooptation(c: PoolClient, id: number, a: AccesRecrutement): Promise<CooptationVerrouillee> {
  const { rows } = await c.query<CooptationVerrouillee>(
    `select k.id::int as id, k.id_offre::int as "idOffre", o.intitule as "intituleOffre", k.id_coopteur as "idCoopteur",
            k.candidat_prenom as prenom, k.candidat_nom as nom, k.candidat_email as email, k.cle_nom as "cleNom",
            k.candidat_telephone as telephone, k.candidat_linkedin as linkedin, k.statut, k.evaluation,
            k.id_candidature::int as "idCandidature", k.anonymisee_le is not null as anonymisee
       from public.recrutement_cooptations k join public.recrutement_offres o on o.id = k.id_offre
      where k.id = $1 and ($2::int is null or o.id_charge_recrutement = $2)
      for update of k`,
    [id, a.idPortefeuille],
  );
  if (!rows[0]) throw new RefusMetier("Cooptation introuvable ou hors de votre portefeuille.");
  if (rows[0].anonymisee) throw new RefusMetier("Cette cooptation a été anonymisée (durée de conservation dépassée).");
  return rows[0];
}

const periode = (debut: string | null, fin: string | null) =>
  debut || fin ? `du ${debut ?? "—"} au ${fin ?? "—"}` : "sans date limite";

// ------------------------------------------------------------------------------------------------
// Offres : ouverture et retrait de la cooptation (L1-G02, L1-G03), statut Lot 2 (L1-G04), responsables.
// ------------------------------------------------------------------------------------------------

/** L1-G02 : ouvre une offre publiée à la cooptation, avec dates de début et de fin facultatives. */
export async function ouvrirCooptation(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = lireId(texte(f, "idOffre"));
  const debut = texte(f, "debut") || null;
  const fin = texte(f, "fin") || null;
  if (!id) return echec("Offre invalide.");
  if ((debut && !DATE_ISO.test(debut)) || (fin && !DATE_ISO.test(fin))) return echec("Dates invalides.");
  if (debut && fin && fin < debut) return echec("La date de fin doit suivre la date de début.");
  if (fin && fin < aujourdhuiParis()) return echec("La date de fin est déjà passée.");

  const r = await transaction(async (c) => {
    const o = await verrouillerOffre(c, id, a);
    if (o.statut !== "PUBLIEE") throw new RefusMetier(`Seule une offre publiée peut être ouverte à la cooptation (statut actuel : ${LIBELLES_STATUT_OFFRE[o.statut]}).`);
    await c.query(
      `update public.recrutement_offres set ouverte_cooptation = true, cooptation_debut = $2, cooptation_fin = $3,
              cooptation_ouverte_le = now(), cooptation_ouverte_par = $4 where id = $1`,
      [id, debut, fin, a.utilisateur.id],
    );
    await tracer(
      {
        objet: "OFFRE",
        idObjet: id,
        action: "OUVERTURE_COOPTATION",
        auteur: a.utilisateur.id,
        ancienne: o.ouverte ? `Ouverte ${periode(o.debut, o.fin)}` : "Non ouverte",
        nouvelle: `Ouverte ${periode(debut, fin)}`,
      },
      c,
    );
    return { ok: true as const, message: `« ${o.intitule} » est ouverte à la cooptation ${periode(debut, fin)}.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** L1-G03 : retire l'offre de l'écran salarié ; les cooptations reçues restent consultables et traitables. */
export async function retirerCooptation(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = lireId(texte(f, "idOffre"));
  if (!id) return echec("Offre invalide.");
  const r = await transaction(async (c) => {
    const o = await verrouillerOffre(c, id, a);
    if (!o.ouverte) throw new RefusMetier("Cette offre n’est pas ouverte à la cooptation.");
    await c.query("update public.recrutement_offres set ouverte_cooptation = false where id = $1", [id]);
    await tracer(
      { objet: "OFFRE", idObjet: id, action: "RETRAIT_COOPTATION", auteur: a.utilisateur.id, ancienne: "Ouverte à la cooptation", nouvelle: "Retirée", commentaire: texte(f, "commentaire") },
      c,
    );
    return { ok: true as const, message: `« ${o.intitule} » est retirée de la cooptation : elle n’apparaît plus côté salarié. Les cooptations reçues restent traitables.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

/**
 * Socle Lot 2 : change le statut d'une offre. Suspendre ou clôturer la retire automatiquement de la
 * cooptation (L1-G04) : c'est le déclencheur SQL `recrutement_offres_retrait_auto` qui s'en charge.
 */
export async function changerStatutOffre(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = lireId(texte(f, "idOffre"));
  const statut = texte(f, "statut") as StatutOffre;
  if (!id || !STATUTS_OFFRE.includes(statut)) return echec("Statut d’offre invalide.");
  const r = await transaction(async (c) => {
    const o = await verrouillerOffre(c, id, a);
    if (o.statut === statut) throw new RefusMetier("L’offre a déjà ce statut.");
    await c.query("update public.recrutement_offres set statut = $2 where id = $1", [id, statut]);
    await tracer(
      { objet: "OFFRE", idObjet: id, action: "STATUT_OFFRE", auteur: a.utilisateur.id, ancienne: LIBELLES_STATUT_OFFRE[o.statut], nouvelle: LIBELLES_STATUT_OFFRE[statut] },
      c,
    );
    const retrait = o.ouverte && (statut === "SUSPENDUE" || statut === "CLOTUREE");
    return {
      ok: true as const,
      message: `Offre ${LIBELLES_STATUT_OFFRE[statut].toLowerCase()}${retrait ? " : elle est automatiquement retirée de la cooptation et n’apparaît plus côté salarié." : "."}`,
    };
  });
  revalidatePath(CHEMIN);
  return r;
}

/**
 * Responsables et nature du poste : chargé de recrutement (portefeuille), manager du poste (il suit les
 * cooptations de l'offre, recette C-35) et poste de manager (prime majorée). Réservé au responsable RH.
 */
export async function mettreAJourOffre(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  if (a.role !== "RESPONSABLE") return echec("Seul le responsable RH peut modifier ces informations.");
  const id = lireId(texte(f, "idOffre"));
  const idCharge = texte(f, "idCharge") ? lireId(texte(f, "idCharge")) : null;
  const idManager = texte(f, "idManager") ? lireId(texte(f, "idManager")) : null;
  const posteManager = f.get("posteManager") === "on";
  if (!id || (texte(f, "idCharge") && !idCharge) || (texte(f, "idManager") && !idManager)) return echec("Informations invalides.");

  const r = await transaction(async (c) => {
    const o = await verrouillerOffre(c, id, a);
    if (idCharge) {
      const ok = await c.query(
        `select 1 from public.collaborateurs c left join public.recrutement_equipe e using (id_collaborateur)
          where c.id_collaborateur = $1 and (c.profil_acces = 'RH_ADMIN' or e.id_collaborateur is not null)`,
        [idCharge],
      );
      if (!ok.rowCount) throw new RefusMetier("Cette personne ne fait pas partie de l’équipe recrutement.");
    }
    if (idManager) {
      const ok = await c.query("select 1 from public.collaborateurs where id_collaborateur = $1 and profil_acces = 'MANAGER'", [idManager]);
      if (!ok.rowCount) throw new RefusMetier("Le manager du poste doit avoir le profil Manager.");
    }
    await c.query("update public.recrutement_offres set id_charge_recrutement = $2, id_manager = $3, poste_manager = $4 where id = $1", [
      id,
      idCharge,
      idManager,
      posteManager,
    ]);
    const decrire = (charge: number | null, manager: number | null, pm: boolean) =>
      `Chargé : ${charge ?? "aucun"} · Manager du poste : ${manager ?? "aucun"} · Poste de manager : ${pm ? "oui" : "non"}`;
    await tracer(
      { objet: "OFFRE", idObjet: id, action: "RESPONSABLES", auteur: a.utilisateur.id, ancienne: decrire(o.idCharge, o.idManager, o.posteManager), nouvelle: decrire(idCharge, idManager, posteManager) },
      c,
    );
    return { ok: true as const, message: "Informations de l’offre mises à jour." };
  });
  revalidatePath(CHEMIN);
  return r;
}

// ------------------------------------------------------------------------------------------------
// Cooptations : statut unique (L1-G06, recette C-35), transformation (L1-G07), évaluation confidentielle.
// ------------------------------------------------------------------------------------------------

/** Salarié à prévenir après le commit (rempli dans la transaction). */
type Notif = { idCoopteur: number; offre: string; candidat: { prenom: string; nom: string }; message: string };

const RANG: Record<StatutCooptation, number> = { RECUE: 0, ETUDIEE: 1, RETENUE: 2, NON_RETENUE: 2 };
const STATUT_CANDIDATURE: Record<StatutCooptation, string | null> = { RECUE: null, ETUDIEE: "EN_COURS", RETENUE: "RECRUTEE", NON_RETENUE: "REFUSEE" };

/**
 * L1-G06 : un seul enregistrement pour le statut et l'évaluation confidentielle (Reçue, Étudiée, Retenue, Non retenue).
 *   - Retenue ou Non retenue clôture le recrutement : la cooptation passe dans les archives et un message de
 *     décision finale, rédigé par le RH, est envoyé au salarié à l'origine (qui voit « Recrutement clôturé ») ;
 *   - Retenue : date de prise de poste facultative, conservée pour la prime (L1-G10) ;
 *   - Non retenue : motif obligatoire, jamais montré au salarié ;
 *   - un retour en arrière (y compris une sortie des archives) exige un commentaire.
 * L'évaluation est tracée sans son contenu.
 */
export async function traiterCooptation(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = lireId(texte(f, "idCooptation"));
  const statut = texte(f, "statut") as StatutCooptation;
  const commentaire = texte(f, "commentaire");
  const datePrisePoste = texte(f, "datePrisePoste") || null;
  const motif = texte(f, "motifRefus");
  const message = texte(f, "messageCoopteur");
  const evaluation = texte(f, "evaluation");
  if (!id || !STATUTS_COOPTATION.includes(statut)) return echec("Statut invalide.");
  if ([commentaire, motif, message, evaluation].some((t) => t.length > MAX_TEXTE)) return echec(`Textes limités à ${MAX_TEXTE} caractères.`);
  if (statut === "RETENUE" && datePrisePoste && !DATE_ISO.test(datePrisePoste)) return echec("Date de prise de poste invalide.");

  const suivi: { n: Notif | null } = { n: null };
  const r = await transaction(async (c) => {
    const k = await verrouillerCooptation(c, id, a);
    const changeStatut = k.statut !== statut;
    const changeEvaluation = evaluation !== (k.evaluation ?? "");
    if (!changeStatut && !changeEvaluation) throw new RefusMetier("Aucune modification à enregistrer.");
    const messages: string[] = [];

    if (changeStatut) {
      const cloture = estArchivee(statut);
      if (statut === "NON_RETENUE" && !motif) throw new RefusMetier("Indiquez le motif (visible du seul profil recrutement).");
      if (cloture && !message) throw new RefusMetier("Rédigez le message de décision finale adressé au salarié à l’origine de la cooptation.");
      const retour = RANG[statut] < RANG[k.statut] || (estArchivee(k.statut) && !cloture);
      if (retour && !commentaire) throw new RefusMetier("Un retour à un statut précédent doit être justifié par un commentaire.");
      await c.query(
        `update public.recrutement_cooptations
            set statut = $2, date_prise_poste = case when $2 = 'RETENUE' then $3::date else null end,
                motif_refus = case when $2 = 'NON_RETENUE' then $4 else null end,
                message_coopteur = coalesce($5, message_coopteur),
                message_envoye_le = case when $5 is null then message_envoye_le else now() end,
                message_envoye_par = case when $5 is null then message_envoye_par else $6 end,
                updated_at = now(), dernier_contact_le = now()
          where id = $1`,
        [id, statut, datePrisePoste, motif || null, cloture ? message : null, a.utilisateur.id],
      );
      const statutCandidature = STATUT_CANDIDATURE[statut];
      if (k.idCandidature && statutCandidature)
        await c.query(
          `update public.recrutement_candidatures set statut = $2, date_prise_poste = case when $2 = 'RECRUTEE' then $3::date else null end,
                  motif_refus = case when $2 = 'REFUSEE' then $4 else null end where id = $1`,
          [k.idCandidature, statutCandidature, datePrisePoste, motif || null],
        );
      const detail = statut === "RETENUE" && datePrisePoste ? ` (prise de poste le ${datePrisePoste})` : "";
      await tracer(
        { objet: "COOPTATION", idObjet: id, action: "STATUT", auteur: a.utilisateur.id, ancienne: LIBELLES_STATUT[k.statut], nouvelle: LIBELLES_STATUT[statut] + detail, commentaire },
        c,
      );
      if (cloture) {
        await tracer({ objet: "COOPTATION", idObjet: id, action: "MESSAGE_COOPTEUR", auteur: a.utilisateur.id, nouvelle: "Recrutement clôturé", commentaire: message }, c);
        suivi.n = { idCoopteur: k.idCoopteur, offre: k.intituleOffre, candidat: { prenom: k.prenom, nom: k.nom }, message };
        messages.push(`Statut passé à « ${LIBELLES_STATUT[statut]} » : recrutement clôturé, message envoyé au salarié à l’origine.`);
      } else messages.push(`Statut passé à « ${LIBELLES_STATUT[statut]} ».`);
    }

    if (changeEvaluation) {
      await c.query("update public.recrutement_cooptations set evaluation = $2, updated_at = now() where id = $1", [id, evaluation || null]);
      await tracer({ objet: "COOPTATION", idObjet: id, action: "EVALUATION", auteur: a.utilisateur.id, commentaire: "Contenu confidentiel non historisé" }, c);
      messages.push("Évaluation enregistrée.");
    }
    return { ok: true as const, message: messages.join(" ") };
  });
  const n = suivi.n;
  if (n) await alerterRecrutementCloture(n.idCoopteur, n.offre, n.candidat, n.message, a.utilisateur);
  revalidatePath(CHEMIN);
  return r;
}

/** L1-G07 : crée la candidature (Lot 2) liée à la cooptation et au salarié à l'origine ; statut « Étudiée ». */
export async function transformerEnCandidature(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = lireId(texte(f, "idCooptation"));
  if (!id) return echec("Cooptation invalide.");
  const r = await transaction(async (c) => {
    const k = await verrouillerCooptation(c, id, a);
    if (k.idCandidature) throw new RefusMetier("Cette cooptation est déjà transformée en candidature.");
    if (estArchivee(k.statut)) throw new RefusMetier("Cette cooptation est archivée.");
    const ins = await c.query<{ id: string }>(
      `insert into public.recrutement_candidatures
         (id_offre, nom, prenom, email, cle_nom, telephone, linkedin, source, id_cooptation, id_coopteur, statut, created_by)
       values ($1, $2, $3, $4, $5, $6, $7, 'COOPTATION', $8, $9, 'NOUVELLE', $10) returning id`,
      [k.idOffre, k.nom, k.prenom, k.email, k.cleNom, k.telephone, k.linkedin, k.id, k.idCoopteur, a.utilisateur.id],
    );
    const idCandidature = Number(ins.rows[0].id);
    const nouveau: StatutCooptation = k.statut === "RECUE" ? "ETUDIEE" : k.statut;
    await c.query(
      "update public.recrutement_cooptations set id_candidature = $2, statut = $3, updated_at = now(), dernier_contact_le = now() where id = $1",
      [id, idCandidature, nouveau],
    );
    await tracer({ objet: "COOPTATION", idObjet: id, action: "TRANSFORMATION", auteur: a.utilisateur.id, nouvelle: `Candidature n° ${idCandidature}` }, c);
    await tracer({ objet: "CANDIDATURE", idObjet: idCandidature, action: "TRANSFORMATION", auteur: a.utilisateur.id, commentaire: `Issue de la cooptation n° ${id}` }, c);
    if (nouveau !== k.statut)
      await tracer({ objet: "COOPTATION", idObjet: id, action: "STATUT", auteur: a.utilisateur.id, ancienne: LIBELLES_STATUT[k.statut], nouvelle: LIBELLES_STATUT[nouveau] }, c);
    return { ok: true as const, message: `Candidature n° ${idCandidature} créée, liée au salarié à l’origine de la cooptation.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

// ------------------------------------------------------------------------------------------------
// Export (L1-G10) et CV.
// ------------------------------------------------------------------------------------------------

/** Lignes de l'export, mêmes filtres que la liste (en cours et archives réunies) ; l'export lui-même est tracé. */
export async function exporterCooptations(f: FiltresCooptations): Promise<{ ok: true; lignes: LigneExport[] } | { ok: false; erreur: string }> {
  const a = await exigerProduction();
  const filtres: FiltresCooptations = {
    offre: lireId(f?.offre),
    statut: STATUTS_COOPTATION.includes(f?.statut as StatutCooptation) ? f.statut : null,
    du: DATE_ISO.test(f?.du ?? "") ? f.du : null,
    au: DATE_ISO.test(f?.au ?? "") ? f.au : null,
    vue: f?.vue === "doublons" || f?.vue === "recrutes" ? f.vue : null,
    archive: false,
  };
  const lignes = await lireExport(filtres, a.idPortefeuille);
  await tracer({ objet: "EXPORT", idObjet: null, action: "EXPORT", auteur: a.utilisateur.id, nouvelle: `${lignes.length} ligne(s)`, commentaire: JSON.stringify(filtres) });
  return { ok: true, lignes };
}

/** CV d'une cooptation (base64), consultation sensible tracée. */
export async function lireCvCooptation(idCooptation: number): Promise<{ ok: true; nom: string; type: string; base64: string } | { ok: false; erreur: string }> {
  const a = await exigerProduction();
  const id = lireId(idCooptation);
  if (!id) return { ok: false, erreur: "Cooptation invalide." };
  const { rows } = await db().query<{ nom: string; type: string; contenu: Buffer }>(
    `select v.nom_fichier as nom, v.type_mime as type, v.contenu
       from public.recrutement_cv v
       join public.recrutement_cooptations k on k.id = v.id_cooptation
       join public.recrutement_offres o on o.id = k.id_offre
      where v.id_cooptation = $1 and ($2::int is null or o.id_charge_recrutement = $2)`,
    [id, a.idPortefeuille],
  );
  if (!rows[0]) return { ok: false, erreur: "CV introuvable ou hors de votre portefeuille." };
  await tracer({ objet: "COOPTATION", idObjet: id, action: "CONSULTATION_CV", auteur: a.utilisateur.id });
  return { ok: true, nom: rows[0].nom, type: rows[0].type, base64: rows[0].contenu.toString("base64") };
}
