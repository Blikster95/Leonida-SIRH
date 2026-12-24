"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { candidatureConservee } from "@/core/securite";
import { documentAutorise, lireCandidaturesRh, lireFiltresCandidatures } from "./candidatures";
import { exigerProduction, lireAcces, lireEquipe, type AccesRecrutement } from "./droits";
import { lireCv } from "./fichier";
import { tracer } from "./historique";
import { alerterEntretien, alerterEtapeManager, alerterNouvelleCandidature } from "./notificationsPilotage";
import { lireParametres } from "./parametres";
import { lireParametresPilotage } from "./parametresPilotage";
import { cleNom } from "./regles";
import { EMAIL } from "./reglesPilotage";
import { echec, RefusMetier, texte, transaction } from "./transaction";
import { LIBELLES_STATUT_CANDIDATURE, STATUTS_CANDIDATURE, estCloturee, type EtatAction, type StatutCandidature } from "./types";
import {
  AVIS,
  LIBELLES_ENTRETIEN,
  LIBELLES_SOURCE,
  LIBELLES_ORIGINE,
  MODALITES,
  MOYENS_INFORMATION,
  ORIGINES_DONNEES,
  TYPES_ENTRETIEN,
  type Avis,
  type Modalite,
  type MoyenInformation,
  type OrigineDonnees,
  type TypeDocument,
  type TypeEntretien,
} from "./typesPilotage";
import { journaliserAction } from "@/core/auth/session";
import { aujourdhuiParis, DATE_ISO, idPositif } from "@/core/outils";

/*
 * Actions des candidatures (L2-C) : saisie manuelle avec détection de doublons non bloquante, fusion,
 * parcours en étapes historisé, refus motivé (liste normalisée), commentaires et échanges, documents,
 * entretiens et avis des intervenants. Chaque action relit le profil et le périmètre côté serveur.
 */

const CHEMIN = "/recrutement";
type Notif = () => Promise<void>;

type CandidatureVerrouillee = {
  id: number;
  idOffre: number | null;
  intituleOffre: string | null;
  statut: StatutCandidature;
  prenom: string;
  nom: string;
  idCooptation: number | null;
  idCharge: number | null;
  idManagerPoste: number | null;
  fusionneeDans: number | null;
  anonymisee: boolean;
};

async function verrouiller(c: PoolClient, id: number, a: AccesRecrutement): Promise<CandidatureVerrouillee> {
  const { rows } = await c.query<CandidatureVerrouillee>(
    `select k.id::int as id, k.id_offre::int as "idOffre", o.intitule as "intituleOffre", k.statut, k.prenom, k.nom,
            k.id_cooptation::int as "idCooptation", o.id_charge_recrutement as "idCharge",
            coalesce(o.id_manager, (select d.id_manager_equipe from public.recrutement_demandes d where d.id = o.id_demande)) as "idManagerPoste",
            k.fusionnee_dans::int as "fusionneeDans", (k.anonymisee_le is not null or not ${candidatureConservee("k")}) as anonymisee
       from public.recrutement_candidatures k left join public.recrutement_offres o on o.id = k.id_offre
      where k.id = $1 and ($2::int is null or o.id is null or o.id_charge_recrutement = $2 or o.id_charge_recrutement is null)
      for update of k`,
    [id, a.idPortefeuille],
  );
  const k = rows[0];
  if (!k) throw new RefusMetier("Candidature introuvable ou hors de votre portefeuille.");
  if (k.anonymisee) throw new RefusMetier("Cette candidature est anonymisée (durée de conservation dépassée).");
  if (k.fusionneeDans) throw new RefusMetier(`Cette candidature a été fusionnée dans la n° ${k.fusionneeDans}.`);
  return k;
}

const toucher = (c: PoolClient, id: number) =>
  c.query("update public.recrutement_candidatures set updated_at = now(), dernier_contact_le = now() where id = $1", [id]);

async function enregistrerDocument(c: PoolClient, idCandidature: number, type: TypeDocument, doc: { nom: string; type: string; contenu: Buffer }, auteur: number) {
  await c.query(
    "insert into public.recrutement_documents (id_candidature, type, nom_fichier, type_mime, contenu, id_auteur) values ($1, $2, $3, $4, $5, $6)",
    [idCandidature, type, doc.nom, doc.type, doc.contenu, auteur],
  );
  await tracer({ objet: "CANDIDATURE", idObjet: idCandidature, action: "DOCUMENT", auteur, nouvelle: `${type} : ${doc.nom}` }, c);
}

// ------------------------------------------------------------------------------------------------
// Création et doublons (L2-C01, L2-C03).
// ------------------------------------------------------------------------------------------------

/**
 * Origine des données et information de la personne (RGPD, art. 13 et 14). Données fournies par elle : elle est informée au
 * moment de la collecte, donc avant l'enregistrement. Données obtenues autrement : elle peut l'être plus tard, dans le mois.
 */
function lireInformation(f: FormData): { origine: OrigineDonnees; le: string | null; moyen: MoyenInformation | null } | { erreur: string } {
  const origine = ORIGINES_DONNEES.find((o) => o === texte(f, "origineDonnees"));
  if (!origine) return { erreur: "Indiquez l’origine des données (RGPD)." };
  if (f.get("information") !== "on") {
    if (origine === "CANDIDAT") return { erreur: "Confirmez que la personne candidate a reçu l’information sur l’usage de ses données (RGPD)." };
    return { origine, le: null, moyen: null };
  }
  const le = texte(f, "informationLe");
  const moyen = MOYENS_INFORMATION.find((m) => m === texte(f, "informationMoyen"));
  if (!DATE_ISO.test(le) || Number.isNaN(Date.parse(le)) || le > aujourdhuiParis()) return { erreur: "Indiquez la date à laquelle la personne a été informée (aujourd’hui au plus tard)." };
  if (!moyen) return { erreur: "Indiquez le moyen utilisé pour informer la personne." };
  return { origine, le, moyen };
}

export type EtatCreation = { ok: true; message: string; idCandidature: number; doublon: boolean } | { ok: false; erreur: string } | null;

/** Saisie manuelle d'une candidature (rattachée à une offre ou spontanée). Doublon : alerte, jamais blocage. */
export async function creerCandidature(_p: EtatCreation, f: FormData): Promise<EtatCreation> {
  const a = await exigerProduction();
  const prenom = texte(f, "prenom");
  const nom = texte(f, "nom");
  const email = texte(f, "email").toLowerCase();
  const telephone = texte(f, "telephone") || null;
  const linkedin = texte(f, "linkedin") || null;
  const source = texte(f, "source");
  const plateforme = texte(f, "plateforme") || null;
  const idOffre = texte(f, "idOffre") ? idPositif(texte(f, "idOffre")) : null;
  if (!prenom || !nom || prenom.length > 80 || nom.length > 80) return echec("Indiquez le prénom et le nom (80 caractères au maximum).");
  if (!EMAIL.test(email) || email.length > 200) return echec("Adresse e-mail invalide.");
  if (telephone && !/^[+\d][\d .-]{5,24}$/.test(telephone)) return echec("Numéro de téléphone invalide.");
  if (linkedin && !/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\//i.test(linkedin)) return echec("Le lien LinkedIn doit commencer par https://www.linkedin.com/.");
  // La cooptation passe toujours par le Lot 1 (transformation), pour garder le lien vers le salarié à l'origine.
  if (!["SITE_CARRIERE", "PLATEFORME", "MANUELLE"].includes(source)) return echec("Origine invalide : une cooptation se transforme depuis l’onglet Cooptations reçues.");
  if (source === "PLATEFORME" && !plateforme) return echec("Précisez la plateforme (LinkedIn, Indeed…).");
  if (texte(f, "idOffre") && !idOffre) return echec("Offre invalide.");
  const info = lireInformation(f);
  if ("erreur" in info) return echec(info.erreur);

  const p = await lireParametres();
  const { cv, erreur: e1 } = await lireCv(f, p.cvTailleMaxKo, ["PDF", "DOCX"], "cv", "Le CV");
  const { cv: lettre, erreur: e2 } = await lireCv(f, p.cvTailleMaxKo, ["PDF", "DOCX"], "lettre", "La lettre de motivation");
  if (e1 || e2) return echec((e1 ?? e2)!);

  const apres: Notif[] = [];
  const r = await transaction(async (c) => {
    let intitule: string | null = null;
    let idCharge: number | null = null;
    if (idOffre) {
      const o = await c.query<{ intitule: string; statut: string; idCharge: number | null }>(
        `select intitule, statut, id_charge_recrutement as "idCharge" from public.recrutement_offres
          where id = $1 and ($2::int is null or id_charge_recrutement = $2 or id_charge_recrutement is null)`,
        [idOffre, a.idPortefeuille],
      );
      if (!o.rows[0]) throw new RefusMetier("Offre introuvable ou hors de votre portefeuille.");
      if (o.rows[0].statut === "CLOTUREE") throw new RefusMetier("Cette offre est clôturée : enregistrez une candidature spontanée.");
      intitule = o.rows[0].intitule;
      idCharge = o.rows[0].idCharge;
    }
    const cle = cleNom(prenom, nom);
    const doublons = await c.query<{ id: number }>(
      `select k.id::int as id from public.recrutement_candidatures k
        where k.fusionnee_dans is null and k.anonymisee_le is null and ${candidatureConservee("k")} and (lower(k.email) = $1 or k.cle_nom = $2) order by k.id`,
      [email, cle],
    );
    const doublon = doublons.rowCount! > 0;
    const ins = await c.query<{ id: string }>(
      `insert into public.recrutement_candidatures
         (id_offre, nom, prenom, email, cle_nom, telephone, linkedin, source, plateforme, statut, doublon_signale, created_by,
          information_attestee, origine_donnees, information_le, information_moyen)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'RECUE', $10, $11, $12, $13, $14, $15) returning id`,
      [idOffre, nom, prenom, email, cle, telephone, linkedin, source, source === "PLATEFORME" ? plateforme : null, doublon, a.utilisateur.id, info.le !== null, info.origine, info.le, info.moyen],
    );
    const id = Number(ins.rows[0].id);
    await tracer({ objet: "CANDIDATURE", idObjet: id, action: "CREATION", auteur: a.utilisateur.id, nouvelle: `${LIBELLES_SOURCE[source as "MANUELLE"]} · ${intitule ?? "spontanée"}` }, c);
    if (doublon)
      await tracer({ objet: "CANDIDATURE", idObjet: id, action: "DOUBLON", auteur: a.utilisateur.id, commentaire: `Même e-mail ou mêmes prénom et nom que : n° ${doublons.rows.map((d) => d.id).join(", ")}` }, c);
    if (cv) await enregistrerDocument(c, id, "CV", cv, a.utilisateur.id);
    if (lettre) await enregistrerDocument(c, id, "LETTRE", lettre, a.utilisateur.id);
    const destinataires = idCharge ? [idCharge] : (await lireEquipe()).map((m) => m.id);
    apres.push(() => alerterNouvelleCandidature(destinataires, id, intitule, a.utilisateur.id, doublon));
    return {
      ok: true as const,
      idCandidature: id,
      doublon,
      message: doublon
        ? `Candidature n° ${id} enregistrée. Attention : doublon possible avec ${doublons.rows.map((d) => `n° ${d.id}`).join(", ")}. Vérifiez la fiche et fusionnez si besoin.`
        : `Candidature n° ${id} enregistrée.`,
    };
  });
  for (const n of apres) await n();
  revalidatePath(CHEMIN);
  return r;
}

/** Consigne l'origine des données et l'information donnée à la personne, après l'enregistrement de la candidature. */
export async function enregistrerInformation(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = idPositif(texte(f, "id"));
  if (!id) return echec("Candidature invalide.");
  const info = lireInformation(f);
  if ("erreur" in info) return echec(info.erreur);
  const r = await transaction(async (c) => {
    await verrouiller(c, id, a);
    // Pas de `dernier_contact_le` : informer la personne ne prolonge pas la conservation de ses données.
    await c.query(
      `update public.recrutement_candidatures set origine_donnees = $2, information_le = $3, information_moyen = $4, information_attestee = $3::date is not null, updated_at = now()
        where id = $1`,
      [id, info.origine, info.le, info.moyen],
    );
    await tracer({ objet: "CANDIDATURE", idObjet: id, action: "INFORMATION_RGPD", auteur: a.utilisateur.id, nouvelle: `${LIBELLES_ORIGINE[info.origine]} · ${info.le ? `informée le ${info.le.split("-").reverse().join("/")}` : "pas encore informée"}` }, c);
    return { ok: true as const, message: "Information RGPD enregistrée." };
  });
  revalidatePath(CHEMIN);
  return r;
}

/**
 * Fusion (L2-C03) : la candidature `doublon` est rattachée à `garder` ; ses documents, commentaires, entretiens
 * et son lien de cooptation sont transférés ; elle n'est jamais supprimée (historique conservé, tracé des deux côtés).
 */
export async function fusionnerCandidatures(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const garder = idPositif(texte(f, "garder"));
  const doublon = idPositif(texte(f, "doublon"));
  if (!garder || !doublon || garder === doublon) return echec("Choisissez deux candidatures différentes.");
  const r = await transaction(async (c) => {
    // Verrous toujours pris dans l'ordre des identifiants (pas d'interblocage entre deux fusions croisées).
    const premier = await verrouiller(c, Math.min(garder, doublon), a);
    const second = await verrouiller(c, Math.max(garder, doublon), a);
    const [g, d] = premier.id === garder ? [premier, second] : [second, premier];
    if (d.idCooptation && g.idCooptation) throw new RefusMetier("Les deux candidatures sont issues de cooptations : fusion impossible (lien vers chaque salarié à l’origine).");
    for (const t of ["recrutement_documents", "recrutement_candidature_notes", "recrutement_entretiens"])
      await c.query(`update public.${t} set id_candidature = $1 where id_candidature = $2`, [g.id, d.id]);
    if (d.idCooptation) {
      await c.query("update public.recrutement_candidatures set id_cooptation = null, id_coopteur = null where id = $1", [d.id]);
      await c.query(
        "update public.recrutement_candidatures k set id_cooptation = $2, id_coopteur = (select id_coopteur from public.recrutement_cooptations where id = $2), source = 'COOPTATION' where id = $1",
        [g.id, d.idCooptation],
      );
      await c.query("update public.recrutement_cooptations set id_candidature = $1 where id = $2", [g.id, d.idCooptation]);
    }
    await c.query("update public.recrutement_candidatures set fusionnee_dans = $1, updated_at = now() where id = $2", [g.id, d.id]);
    await c.query("update public.recrutement_candidatures set doublon_signale = false, updated_at = now() where id = $1", [g.id]);
    await tracer({ objet: "CANDIDATURE", idObjet: g.id, action: "FUSION", auteur: a.utilisateur.id, nouvelle: `Reprend la candidature n° ${d.id}`, commentaire: texte(f, "commentaire") }, c);
    await tracer({ objet: "CANDIDATURE", idObjet: d.id, action: "FUSION", auteur: a.utilisateur.id, nouvelle: `Fusionnée dans la candidature n° ${g.id}` }, c);
    return { ok: true as const, message: `Candidature n° ${d.id} fusionnée dans la n° ${g.id} : documents, commentaires, entretiens et historique conservés.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

// ------------------------------------------------------------------------------------------------
// Parcours (L2-C04) et refus motivé (L2-C06).
// ------------------------------------------------------------------------------------------------

const RANG = Object.fromEntries(STATUTS_CANDIDATURE.map((s, i) => [s, i])) as Record<StatutCandidature, number>;

export async function changerEtape(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = idPositif(texte(f, "id"));
  const statut = texte(f, "statut") as StatutCandidature;
  const commentaire = texte(f, "commentaire");
  const motifCode = texte(f, "motifCode");
  const motifPrecision = texte(f, "motifPrecision");
  const datePrisePoste = texte(f, "datePrisePoste") || null;
  if (!id || !STATUTS_CANDIDATURE.includes(statut)) return echec("Étape invalide.");
  if (commentaire.length > 2000 || motifPrecision.length > 2000) return echec("Textes limités à 2 000 caractères.");
  if (datePrisePoste && !/^\d{4}-\d{2}-\d{2}$/.test(datePrisePoste)) return echec("Date de prise de poste invalide.");
  const { motifsRefus } = await lireParametresPilotage();
  if (statut === "REFUSEE") {
    if (!motifsRefus.includes(motifCode)) return echec("Choisissez le motif de refus dans la liste.");
    if (motifCode === "Autre" && !motifPrecision) return echec("Précisez le motif de refus.");
  }

  // RGPD, art. 22 : aucune décision finale automatique. La base refuse aussi une décision sans auteur (migration 0048).
  const finale = estCloturee(statut);
  if (finale && f.get("validationHumaine") !== "on") return echec("Confirmez que la décision a été prise après examen de la candidature par une personne (RGPD, art. 22).");

  const apres: Notif[] = [];
  const r = await transaction(async (c) => {
    const k = await verrouiller(c, id, a);
    if (k.statut === statut) throw new RefusMetier("La candidature est déjà à cette étape.");
    const retour = estCloturee(k.statut) || RANG[statut] < RANG[k.statut];
    if (retour && statut !== "REFUSEE" && !commentaire) throw new RefusMetier("Un retour en arrière ou une réouverture doit être justifié par un commentaire.");
    await c.query(
      `update public.recrutement_candidatures
          set statut = $2, etape_changee_le = now(), dernier_contact_le = now(), updated_at = now(),
              motif_refus_code = case when $2 = 'REFUSEE' then $3 else null end,
              motif_refus = case when $2 = 'REFUSEE' then nullif($4, '') else null end,
              date_prise_poste = case when $2 = 'FINALISEE' then $5::date else date_prise_poste end,
              decision_validee_par = $6, decision_validee_le = case when $6::int is not null then now() end
        where id = $1`,
      [id, statut, motifCode, motifPrecision, datePrisePoste, finale ? a.utilisateur.id : null],
    );
    await tracer(
      {
        objet: "CANDIDATURE",
        idObjet: id,
        action: statut === "REFUSEE" ? "REFUS_CANDIDATURE" : "ETAPE",
        auteur: a.utilisateur.id,
        ancienne: LIBELLES_STATUT_CANDIDATURE[k.statut],
        nouvelle: LIBELLES_STATUT_CANDIDATURE[statut] + (statut === "REFUSEE" ? ` (${motifCode})` : ""),
        commentaire: [commentaire, statut === "REFUSEE" ? motifPrecision : ""].filter(Boolean).join(" · ") || null,
      },
      c,
    );
    // Le manager du poste est prévenu des étapes qui l'attendent et de la clôture (sans donnée personnelle).
    if (k.idManagerPoste && k.intituleOffre && ["ENTRETIEN_MANAGER", "DECISION", "FINALISEE"].includes(statut)) {
      const intitule = k.intituleOffre;
      apres.push(() => alerterEtapeManager(k.idManagerPoste, intitule, LIBELLES_STATUT_CANDIDATURE[statut], statut !== "FINALISEE", a.utilisateur.id));
    }
    const rappel = k.idCooptation && estCloturee(statut) ? " Pensez à clôturer la cooptation liée (message au salarié à l’origine) dans l’onglet Cooptations reçues." : "";
    return { ok: true as const, message: `Étape « ${LIBELLES_STATUT_CANDIDATURE[statut]} » enregistrée.${rappel}` };
  });
  for (const n of apres) await n();
  revalidatePath(CHEMIN);
  return r;
}

// ------------------------------------------------------------------------------------------------
// Commentaires internes, échanges et documents (L2-C02, L2-C07).
// ------------------------------------------------------------------------------------------------

export async function ajouterNote(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = idPositif(texte(f, "id"));
  const type = texte(f, "type") === "ECHANGE" ? "ECHANGE" : "COMMENTAIRE";
  const contenu = texte(f, "contenu");
  if (!id) return echec("Candidature invalide.");
  if (!contenu || contenu.length > 4000) return echec("Saisissez un texte (4 000 caractères au maximum).");
  const r = await transaction(async (c) => {
    await verrouiller(c, id, a);
    await c.query("insert into public.recrutement_candidature_notes (id_candidature, type, contenu, id_auteur) values ($1, $2, $3, $4)", [id, type, contenu, a.utilisateur.id]);
    await toucher(c, id);
    // Le contenu n'est pas recopié dans l'historique (il reste confidentiel dans la fiche).
    await tracer({ objet: "CANDIDATURE", idObjet: id, action: type, auteur: a.utilisateur.id }, c);
    return { ok: true as const, message: type === "ECHANGE" ? "Échange consigné." : "Commentaire interne ajouté (invisible des managers)." };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** Document (base64) : profil recrutement, ou manager du périmètre pour CV et lettre. Consultation tracée. */
export async function lireDocument(idDocument: number): Promise<{ ok: true; nom: string; type: string; base64: string } | { ok: false; erreur: string }> {
  const a = await lireAcces();
  const id = idPositif(idDocument);
  if (!id) return { ok: false, erreur: "Document invalide." };
  const ok = await documentAutorise(id, a);
  if (!ok) return { ok: false, erreur: "Document introuvable ou non autorisé." };
  const { rows } = await db().query<{ nom: string; type: string; contenu: Buffer }>(
    "select nom_fichier as nom, type_mime as type, contenu from public.recrutement_documents where id = $1",
    [id],
  );
  await tracer({ objet: "CANDIDATURE", idObjet: ok.idCandidature, action: "CONSULTATION_DOCUMENT", auteur: a.utilisateur.id, nouvelle: rows[0].nom });
  return { ok: true, nom: rows[0].nom, type: rows[0].type, base64: rows[0].contenu.toString("base64") };
}

// ------------------------------------------------------------------------------------------------
// Entretiens (L2-C05) et avis (L2-M05, paramétrable).
// ------------------------------------------------------------------------------------------------

const quandFr = (iso: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date(iso));

export async function programmerEntretien(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const id = idPositif(texte(f, "id"));
  const type = texte(f, "type") as TypeEntretien;
  const date = texte(f, "date");
  const heure = texte(f, "heure");
  const duree = Number(texte(f, "duree") || 60);
  const modalite = texte(f, "modalite") as Modalite;
  const lieu = texte(f, "lieu");
  const intervenants = [...new Set(f.getAll("intervenants").map((v) => idPositif(String(v))).filter((v): v is number => !!v))];
  if (!id || !TYPES_ENTRETIEN.includes(type) || !MODALITES.includes(modalite)) return echec("Entretien invalide.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(heure)) return echec("Indiquez la date et l’heure de l’entretien.");
  if (!Number.isInteger(duree) || duree < 15 || duree > 480) return echec("Durée entre 15 et 480 minutes.");
  if (lieu.length > 200) return echec("Lieu ou lien limité à 200 caractères.");
  if (!intervenants.length) return echec("Associez au moins un intervenant.");
  if (intervenants.length > 10) return echec("10 intervenants au maximum.");

  const apres: Notif[] = [];
  const r = await transaction(async (c) => {
    const k = await verrouiller(c, id, a);
    if (estCloturee(k.statut)) throw new RefusMetier("Le processus de cette candidature est clôturé.");
    // Heure saisie en heure de Paris.
    const { rows: t } = await c.query<{ debut: string; futur: boolean }>(
      "select (($1::date + $2::time) at time zone 'Europe/Paris')::text as debut, ($1::date + $2::time) at time zone 'Europe/Paris' > now() as futur",
      [date, heure],
    );
    if (!t[0].futur) throw new RefusMetier("L’entretien doit être programmé dans le futur.");
    const presents = await c.query<{ id: number }>(
      "select id_collaborateur as id from public.collaborateurs where id_collaborateur = any($1::int[]) and (date_fin_contrat is null or date_fin_contrat >= current_date)",
      [intervenants],
    );
    if (presents.rowCount !== intervenants.length) throw new RefusMetier("Un intervenant est introuvable ou n’est plus présent.");
    const ins = await c.query<{ id: string }>(
      `insert into public.recrutement_entretiens (id_candidature, type, debut, duree_minutes, modalite, lieu, id_auteur)
       values ($1, $2, $3, $4, $5, $6, $7) returning id`,
      [id, type, t[0].debut, duree, modalite, lieu, a.utilisateur.id],
    );
    const idEntretien = Number(ins.rows[0].id);
    for (const i of intervenants)
      await c.query("insert into public.recrutement_entretien_intervenants (id_entretien, id_collaborateur) values ($1, $2)", [idEntretien, i]);
    // L'étape suit l'entretien programmé si elle est en retard sur lui.
    const etape: StatutCandidature = type === "RH" ? "ENTRETIEN_RH" : type === "MANAGER" ? "ENTRETIEN_MANAGER" : "ENTRETIEN_COMPLEMENTAIRE";
    if (RANG[k.statut] < RANG[etape]) {
      await c.query("update public.recrutement_candidatures set statut = $2, etape_changee_le = now() where id = $1", [id, etape]);
      await tracer({ objet: "CANDIDATURE", idObjet: id, action: "ETAPE", auteur: a.utilisateur.id, ancienne: LIBELLES_STATUT_CANDIDATURE[k.statut], nouvelle: LIBELLES_STATUT_CANDIDATURE[etape] }, c);
    }
    await toucher(c, id);
    const quand = quandFr(t[0].debut);
    await tracer({ objet: "CANDIDATURE", idObjet: id, action: "ENTRETIEN", auteur: a.utilisateur.id, nouvelle: `${LIBELLES_ENTRETIEN[type]} · ${quand}` }, c);
    apres.push(() => alerterEntretien(intervenants, k.intituleOffre, quand, a.utilisateur.id));
    return { ok: true as const, message: `${LIBELLES_ENTRETIEN[type]} programmé le ${quand}. Les intervenants sont notifiés.` };
  });
  for (const n of apres) await n();
  revalidatePath(CHEMIN);
  return r;
}

/** Compte rendu et statut d'un entretien (réalisé, annulé). */
export async function mettreAJourEntretien(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await exigerProduction();
  const idEntretien = idPositif(texte(f, "idEntretien"));
  const statut = texte(f, "statut");
  const compteRendu = texte(f, "compteRendu");
  if (!idEntretien || !["PROGRAMME", "REALISE", "ANNULE"].includes(statut)) return echec("Entretien invalide.");
  if (compteRendu.length > 4000) return echec("Compte rendu limité à 4 000 caractères.");
  const r = await transaction(async (c) => {
    const e = await c.query<{ idCandidature: number; statut: string }>(
      "select id_candidature::int as \"idCandidature\", statut from public.recrutement_entretiens where id = $1 for update",
      [idEntretien],
    );
    if (!e.rows[0]) throw new RefusMetier("Entretien introuvable.");
    await verrouiller(c, e.rows[0].idCandidature, a);
    await c.query("update public.recrutement_entretiens set statut = $2, compte_rendu = nullif($3, '') where id = $1", [idEntretien, statut, compteRendu]);
    await toucher(c, e.rows[0].idCandidature);
    await tracer({ objet: "CANDIDATURE", idObjet: e.rows[0].idCandidature, action: "ENTRETIEN_MAJ", auteur: a.utilisateur.id, ancienne: e.rows[0].statut, nouvelle: statut, commentaire: compteRendu ? "Compte rendu saisi" : null }, c);
    return { ok: true as const, message: "Entretien mis à jour." };
  });
  revalidatePath(CHEMIN);
  return r;
}

/**
 * Avis et évaluation d'un intervenant sur son entretien. Profil recrutement : toujours ; manager (ou autre
 * intervenant) : seulement si le paramètre `avis_manager_entretien` est activé (À VALIDER, L2-M05).
 */
export async function saisirAvis(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const idEntretien = idPositif(texte(f, "idEntretien"));
  const avis = texte(f, "avis") as Avis;
  const evaluation = texte(f, "evaluation");
  if (!idEntretien || !AVIS.includes(avis)) return echec("Choisissez un avis.");
  if (evaluation.length > 2000) return echec("Évaluation limitée à 2 000 caractères.");
  const { avisManagerEntretien } = await lireParametresPilotage();
  if (!a.production && !avisManagerEntretien) return echec("La saisie de l’avis par le manager n’est pas activée.");
  const r = await transaction(async (c) => {
    const u = await c.query<{ idCandidature: number }>(
      `update public.recrutement_entretien_intervenants i set avis = $3, evaluation = nullif($4, ''), saisi_le = now()
         from public.recrutement_entretiens e
        where i.id_entretien = e.id and i.id_entretien = $1 and i.id_collaborateur = $2 and e.statut <> 'ANNULE'
          and exists (select 1 from public.recrutement_candidatures k where k.id = e.id_candidature and ${candidatureConservee("k")})
        returning e.id_candidature::int as "idCandidature"`,
      [idEntretien, a.utilisateur.id, avis, evaluation],
    );
    if (!u.rows[0]) throw new RefusMetier("Vous n’intervenez pas dans cet entretien.");
    await tracer({ objet: "CANDIDATURE", idObjet: u.rows[0].idCandidature, action: "AVIS", auteur: a.utilisateur.id, nouvelle: avis, commentaire: "Évaluation confidentielle non historisée" }, c);
    return { ok: true as const, message: "Avis enregistré : il est transmis à l’équipe recrutement." };
  });
  revalidatePath(CHEMIN);
  return r;
}

// ------------------------------------------------------------------------------------------------
// Export (L2-T03).
// ------------------------------------------------------------------------------------------------

export type TableauExport = { ok: true; entetes: string[]; lignes: (string | number | null)[][] } | { ok: false; erreur: string };

export async function exporterCandidatures(p: { offre?: string; etape?: string; source?: string; q?: string; filtre?: string }): Promise<TableauExport> {
  const a = await exigerProduction();
  const f = lireFiltresCandidatures(p ?? {});
  const lignes = await lireCandidaturesRh(f, a);
  // Le texte recherché est souvent un nom ou un e-mail : il n'est pas conservé.
  const { q, ...filtres } = f;
  await tracer({ objet: "EXPORT", idObjet: null, action: "EXPORT", auteur: a.utilisateur.id, nouvelle: `Candidatures : ${lignes.length} ligne(s)`, commentaire: JSON.stringify({ ...filtres, recherche: Boolean(q) }) });
  if (!(await journaliserAction({ action: "RGPD_EXPORT", ressource: { type: "candidatures" }, metadata: { lignes: lignes.length } }))) return { ok: false, erreur: "Journal d’audit indisponible : export annulé." };
  return {
    ok: true,
    entetes: ["N°", "Candidat", "E-mail", "Offre", "Réf. offre", "Origine", "Coopteur", "Étape", "Reçue le", "Étape depuis le", "Jours sans action", "Doublon"],
    lignes: lignes.map((l) => [
      l.id,
      l.candidat,
      l.email,
      l.intituleOffre ?? "Candidature spontanée",
      l.referenceOffre,
      LIBELLES_SOURCE[l.source] + (l.plateforme ? ` (${l.plateforme})` : ""),
      l.coopteur,
      LIBELLES_STATUT_CANDIDATURE[l.statut],
      l.creeLe.slice(0, 10),
      l.etapeChangeeLe.slice(0, 10),
      l.joursSansAction,
      l.doublon ? "Oui" : "Non",
    ]),
  };
}
