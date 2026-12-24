"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { nomPropre } from "@/core/auth/identite";
import { PRESENT } from "@/core/auth/session";
import { aujourdhuiParis, DATE_ISO, idPositif } from "@/core/outils";
import { alerterSeuilsBudget, managersDe } from "./alertesBudget";
import { rejouerAutomatismes } from "./automatismes";
import { lireAcces, lireValideursRh, type AccesFormation } from "./droits";
import { fichierTableau, type Fichier } from "./export";
import { tracer } from "./historique";
import { notifier } from "./notifications";
import { lireParametresFormation } from "./parametres";
import { libelleService } from "./services";
import { lireBesoin, lireBesoins, lireDejaSuivis, lireEnveloppes, placesLibres, type FiltresBesoins } from "./suivi";
import { decimal, echec, prochaineReference, RefusMetier, texte, transaction } from "./transaction";
import type { EtatAction } from "./types";
import {
  LIBELLES_STATUT_BESOIN,
  LIBELLES_STATUT_REALISATION,
  MOTIFS_BESOIN,
  PRIORITES,
  SOURCES_BESOIN,
  type BesoinDetail,
  type MotifBesoin,
  type Priorite,
  type StatutBesoin,
} from "./typesSuivi";

/*
 * Lot 2 – Besoins de formation (F2-01 à F2-09) : saisie, double validation (RG-01) et passage en planification.
 * Règle du premier valideur : le manager direct commun aux bénéficiaires.
 *   - Le manager qui exprime un besoin pour ses N-1 vaut première validation (statut « Validé par le manager »).
 *   - Un manager qui se désigne lui-même : son propre N+1, puis les RH.
 *   - Le directeur général (sans manager) : les RH seuls.
 * Refus et demande de complément exigent un commentaire ; chaque transition est tracée et notifiée.
 */

const CHEMIN = "/formation";
const lienBesoin = (id: number) => `/formation?onglet=besoins&besoin=${id}`;
const nom = (p: string, n: string) => `${p} ${nomPropre(n)}`;

type Beneficiaire = { id: number; prenom: string; nom: string; service: string; manager: number | null };

async function lireBeneficiaires(ids: number[]): Promise<Beneficiaire[]> {
  const { rows } = await db().query<Beneficiaire>(
    `select c.id_collaborateur as id, c.prenom, c.nom, c.code_service as service,
            (select m.id_collaborateur from public.collaborateurs m where m.id_collaborateur = c.id_manager
                and (m.date_fin_contrat is null or m.date_fin_contrat >= (now() at time zone 'Europe/Paris')::date)) as manager
       from public.collaborateurs c where c.id_collaborateur = any($1) and ${PRESENT}`,
    [ids],
  );
  return rows;
}

/** Message de jauge non bloquant (RG-07) pour les services des bénéficiaires, une fois le coût ajouté. */
async function messageBudget(beneficiaires: Beneficiaire[], coutParPersonne: number | null, annee: number): Promise<string | null> {
  if (!coutParPersonne) return null;
  const p = await lireParametresFormation();
  const parService = new Map<string, number>();
  for (const b of beneficiaires) parService.set(b.service, (parService.get(b.service) ?? 0) + coutParPersonne);
  const enveloppes = await lireEnveloppes(annee, [...parService.keys()]);
  const messages: string[] = [];
  for (const e of enveloppes) {
    const apres = e.consomme + (parService.get(e.codeService) ?? 0);
    const pct = e.disponible > 0 ? Math.round((apres / e.disponible) * 100) : 999;
    if (pct > 100)
      messages.push(`Dépassement : l’enveloppe ${e.service} ${annee} passerait à ${pct} % (non bloquant, dérogation ou autre financement à prévoir).`);
    else if (pct >= p.budgetSeuilAlerte) messages.push(`Attention : l’enveloppe ${e.service} ${annee} atteindrait ${pct} %.`);
  }
  return messages.length ? messages.join(" ") : null;
}

/** Enveloppes qui dépasseraient 100 % une fois le coût ajouté (dérogation RH, BS-34). */
async function depassements(beneficiaires: Beneficiaire[], coutParPersonne: number | null, annee: number): Promise<string[]> {
  if (!coutParPersonne) return [];
  const parService = new Map<string, number>();
  for (const b of beneficiaires) parService.set(b.service, (parService.get(b.service) ?? 0) + coutParPersonne);
  const enveloppes = await lireEnveloppes(annee, [...parService.keys()]);
  return enveloppes
    .filter((e) => e.consomme + (parService.get(e.codeService) ?? 0) > e.disponible)
    .map((e) => `${e.service} (${e.disponible > 0 ? Math.round(((e.consomme + (parService.get(e.codeService) ?? 0)) / e.disponible) * 100) : 999} %)`);
}

/** Bénéficiaires autorisés selon le profil : soi-même ; ses N-1 (manager) ; tout salarié présent (équipe formation). */
function controlerPerimetre(a: AccesFormation, benef: Beneficiaire[]) {
  for (const b of benef) {
    if (b.id === a.utilisateur.id || a.gestion) continue;
    if (a.manager && b.manager === a.utilisateur.id) continue;
    throw new RefusMetier(`${nom(b.prenom, b.nom)} n’est pas dans votre périmètre (collaborateurs directs).`);
  }
  const managers = new Set(benef.map((b) => b.manager));
  if (managers.size > 1) throw new RefusMetier("Les bénéficiaires d’un même besoin doivent avoir le même manager direct : créez un besoin par équipe.");
}

// --- Saisie ---------------------------------------------------------------------------------------------
/** Crée ou modifie un besoin (brouillon ou à compléter), puis l'enregistre en brouillon ou le soumet. */
export async function enregistrerBesoin(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  // Les salariés passent par « Demander à m’inscrire » (source Inscription) ; la saisie libre est réservée aux managers et RH.
  if (!a.manager && !a.gestion) return echec("La saisie d’un besoin est réservée aux managers et à l’équipe formation.");
  const id = texte(f, "id") ? idPositif(texte(f, "id")) : null;
  const soumettre = texte(f, "envoi") === "soumettre";
  const ids = [...new Set(f.getAll("beneficiaires").map((v) => idPositif(String(v))).filter((v): v is number => !!v))];
  const idFormation = texte(f, "formation") ? idPositif(texte(f, "formation")) : null;
  const idSession = texte(f, "session") ? idPositif(texte(f, "session")) : null;
  const intituleLibre = texte(f, "intitule").slice(0, 150) || null;
  const competence = texte(f, "competence") || null;
  const motif = texte(f, "motif") as MotifBesoin;
  const priorite = (texte(f, "priorite") || "NORMALE") as Priorite;
  const periode = texte(f, "periode").slice(0, 60) || null;
  const justification = texte(f, "justification").slice(0, 2000);
  const cout = decimal(texte(f, "cout"));

  const erreurs: Record<string, string> = {};
  if (!ids.length) erreurs.beneficiaires = "Choisissez au moins un bénéficiaire.";
  if (!idFormation && !intituleLibre) erreurs.intitule = "Choisissez une formation du catalogue ou saisissez un intitulé libre.";
  if (!(motif in MOTIFS_BESOIN)) erreurs.motif = "Choisissez un motif.";
  if (!(priorite in PRIORITES)) erreurs.priorite = "Priorité invalide.";
  if (cout !== null && (!Number.isFinite(cout) || cout < 0 || cout > 1_000_000)) erreurs.cout = "Montant invalide (en euros, positif).";
  if (soumettre && justification.length < 10) erreurs.justification = "Justifiez le besoin (10 caractères minimum).";
  if (Object.keys(erreurs).length) return echec("Le besoin n’est pas complet.", erreurs);

  const benef = await lireBeneficiaires(ids);
  if (benef.length !== ids.length) return echec("Un bénéficiaire n’est plus présent dans l’entreprise.", { beneficiaires: "Bénéficiaire introuvable." });
  if (competence) {
    const { rowCount } = await db().query("select 1 from public.formation_competences where competence = $1 and actif", [competence]);
    if (!rowCount) return echec("Compétence inconnue ou archivée.", { competence: "Compétence inconnue ou archivée." });
  }
  let intituleFormation = intituleLibre;
  let coutDefaut: number | null = null;
  if (idFormation) {
    const { rows } = await db().query<{ intitule: string; cout: number | null }>(
      "select intitule, cout_participant::float8 as cout from public.formation_formations where id = $1 and statut = 'PUBLIEE'",
      [idFormation],
    );
    if (!rows[0]) return echec("Cette formation n’est pas publiée au catalogue.", { formation: "Formation non publiée." });
    intituleFormation = rows[0].intitule;
    coutDefaut = rows[0].cout;
    if (idSession) {
      const { rowCount } = await db().query("select 1 from public.formation_sessions where id = $1 and id_formation = $2 and not annulee", [idSession, idFormation]);
      if (!rowCount) return echec("Session invalide pour cette formation.", { session: "Session invalide." });
    }
  }
  const coutRetenu = cout ?? coutDefaut;

  const r = await transaction(async (c) => {
    controlerPerimetre(a, benef);
    const managerCommun = benef[0].manager;
    // Le manager qui déclare le besoin de ses N-1 vaut première validation ; sinon le manager commun valide.
    const declareParManager = managerCommun !== null && managerCommun === a.utilisateur.id;
    let statut: StatutBesoin = "BROUILLON";
    if (soumettre) statut = declareParManager ? "VALIDE_MANAGER" : "SOUMIS";
    const source = a.gestion && !declareParManager ? "RH" : "MANAGER";

    let idBesoin = id;
    let ancien: StatutBesoin | null = null;
    if (id) {
      const { rows } = await c.query<{ statut: StatutBesoin; demandeur: number; etape: string | null }>(
        "select statut, id_demandeur as demandeur, complement_etape as etape from public.formation_besoins where id = $1 for update",
        [id],
      );
      if (!rows[0] || rows[0].demandeur !== a.utilisateur.id) throw new RefusMetier("Besoin introuvable.");
      if (!["BROUILLON", "A_COMPLETER"].includes(rows[0].statut)) throw new RefusMetier("Ce besoin n’est plus modifiable.");
      ancien = rows[0].statut;
      // Un complément demandé par les RH revient directement aux RH.
      if (soumettre && rows[0].statut === "A_COMPLETER" && rows[0].etape === "RH") statut = "VALIDE_MANAGER";
      await c.query(
        `update public.formation_besoins set statut = $2, id_formation = $3, id_session = $4, intitule_libre = $5, competence = $6, motif = $7,
                priorite = $8, periode = $9, justification = $10, cout_estime = $11, id_valideur_manager = $12,
                soumis_le = case when $2 <> 'BROUILLON' then now() else soumis_le end, complement_etape = null, updated_at = now()
          where id = $1`,
        [id, statut, idFormation, idSession, idFormation ? null : intituleLibre, competence, motif, priorite, periode, justification, coutRetenu, managerCommun],
      );
      await c.query("delete from public.formation_besoins_beneficiaires where id_besoin = $1", [id]);
    } else {
      const reference = await prochaineReference(c, "BES", "formation_besoins");
      const { rows } = await c.query<{ id: number }>(
        `insert into public.formation_besoins (reference, source, statut, id_demandeur, id_formation, id_session, intitule_libre, competence, motif,
                priorite, periode, justification, cout_estime, id_valideur_manager, soumis_le)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, case when $3 <> 'BROUILLON' then now() end) returning id::int as id`,
        [reference, source, statut, a.utilisateur.id, idFormation, idSession, idFormation ? null : intituleLibre, competence, motif, priorite, periode, justification, coutRetenu, managerCommun],
      );
      idBesoin = rows[0].id;
    }
    for (const b of benef) await c.query("insert into public.formation_besoins_beneficiaires values ($1, $2)", [idBesoin, b.id]);
    const action = statut === "BROUILLON" ? "BESOIN_BROUILLON" : statut === "VALIDE_MANAGER" && declareParManager ? "BESOIN_VALIDATION_MANAGER" : "BESOIN_SOUMISSION";
    await tracer({ objet: "BESOIN", idObjet: idBesoin!, action, auteur: a.utilisateur.id, ancienne: ancien, nouvelle: statut, commentaire: intituleFormation }, c);
    return { ok: true as const, id: idBesoin!, statut, managerCommun };
  });
  if (!r.ok) return r;

  // Alertes de cohérence (F2-08) et de budget (RG-07), informatives et non bloquantes.
  const avertissements: string[] = [];
  if (idFormation) {
    const deja = await lireDejaSuivis(ids, idFormation);
    if (deja.length) avertissements.push(`Déjà inscrit ou suivi : ${deja.map((d) => `${d.nom} (${LIBELLES_STATUT_REALISATION[d.statut]})`).join(", ")}.`);
  }
  if (a.voirCouts) {
    const m = await messageBudget(benef, coutRetenu, Number(aujourdhuiParis().slice(0, 4)));
    if (m) avertissements.push(m);
  }
  if (r.statut !== "BROUILLON") {
    const auteur = nom(a.utilisateur.prenom, a.utilisateur.nom);
    const rh = (await lireValideursRh()).map((v) => v.id);
    const destinataires = r.statut === "SOUMIS" && r.managerCommun ? [r.managerCommun] : rh;
    await notifier(destinataires, "ORANGE", `Besoin de formation à valider : ${intituleFormation}`.slice(0, 120), lienBesoin(r.id), `${auteur} a exprimé un besoin de formation « ${intituleFormation} » pour ${benef.map((b) => nom(b.prenom, b.nom)).join(", ")}.`);
    // BS-44 : le salarié concerné est informé du dépôt (sauf s’il en est l’auteur).
    await notifier(benef.map((b) => b.id).filter((x) => x !== a.utilisateur.id), "VERT", `Besoin de formation déposé pour vous : ${intituleFormation}`.slice(0, 120), lienBesoin(r.id), `${auteur} a exprimé un besoin de formation « ${intituleFormation} » vous concernant. Il suit le circuit de validation.`);
  }
  revalidatePath(CHEMIN);
  const base = r.statut === "BROUILLON" ? "Brouillon enregistré." : r.statut === "VALIDE_MANAGER" ? "Besoin transmis aux RH (votre déclaration vaut validation manager)." : "Besoin soumis pour validation.";
  return { ok: true, message: [base, ...avertissements].join(" ") };
}

/** Annulation par le demandeur tant que le besoin n'est pas accepté. */
export async function annulerBesoin(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const id = idPositif(texte(f, "besoin"));
  if (!id) return echec("Besoin invalide.");
  const r = await transaction(async (c) => {
    const { rows } = await c.query<{ statut: StatutBesoin }>(
      `update public.formation_besoins set statut = 'ANNULE', updated_at = now() where id = $1 and id_demandeur = $2
          and statut in ('BROUILLON', 'SOUMIS', 'VALIDE_MANAGER', 'A_COMPLETER') returning statut`,
      [id, a.utilisateur.id],
    );
    if (!rows[0]) throw new RefusMetier("Ce besoin ne peut plus être annulé.");
    await c.query("update public.formation_demandes_inscription set statut = 'ANNULEE', updated_at = now() where id_besoin = $1 and statut <> 'ANNULEE'", [id]);
    await tracer({ objet: "BESOIN", idObjet: id, action: "BESOIN_ANNULATION", auteur: a.utilisateur.id, nouvelle: "ANNULE" }, c);
    return { ok: true as const, message: "Besoin annulé." };
  });
  revalidatePath(CHEMIN);
  return r;
}

// --- Validation -----------------------------------------------------------------------------------------
/** Statut miroir de la demande d'inscription du Lot 1 (onglet « Mes demandes »). */
const MIROIR: Partial<Record<StatutBesoin, string>> = { VALIDE_MANAGER: "VALIDEE_MANAGER", ACCEPTE: "ACCEPTEE", REFUSE: "REFUSEE", ANNULE: "ANNULEE" };

/** Besoin accepté : une réalisation par bénéficiaire (À planifier, Planifié si la session a de la place, sinon liste d'attente). */
async function creerRealisations(c: PoolClient, b: BesoinDetail, cout: number | null, idCharge: number, horsEnveloppe: boolean, attenteAutorisee: boolean) {
  const { rows: f } = await c.query<{ interne: boolean; debut: string | null; fin: string | null }>(
    `select coalesce(fo.module_interne, false) as interne, s.date_debut::text as debut, s.date_fin::text as fin
       from (select 1) x left join public.formation_formations fo on fo.id = $1 left join public.formation_sessions s on s.id = $2`,
    [b.idFormation, b.idSession],
  );
  const jour = aujourdhuiParis();
  let attente = 0;
  let sansSession = 0;
  for (const p of b.beneficiaires) {
    let statut = "A_PLANIFIER";
    let listeAttente = false;
    let debut: string | null = null;
    let fin: string | null = null;
    if (f[0]?.interne) {
      // Module e-learning interne : accessible tout de suite, transitions automatiques (F2-14).
      statut = "PLANIFIE";
      debut = jour;
    } else if (b.idSession) {
      if ((await placesLibres(c, b.idSession)) > 0) {
        statut = "PLANIFIE";
        debut = f[0]?.debut ?? null;
        fin = f[0]?.fin ?? null;
      } else if (attenteAutorisee) {
        listeAttente = true;
        attente++;
      } else {
        // BS-21 (À VALIDER) : session complète → pas d’inscription ; la ligne reste « À planifier » sur un autre créneau.
        sansSession++;
      }
    }
    const annee = Number((debut ?? jour).slice(0, 4));
    const { rows } = await c.query<{ id: number }>(
      `insert into public.formation_realisations (id_besoin, id_collaborateur, id_formation, intitule, id_session, statut, liste_attente, code_service,
              annee_budget, cout_prevu, hors_enveloppe, date_debut, date_fin_prevue, planifie_le, id_charge)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, case when $6 = 'PLANIFIE' then now() end, $14) returning id::int as id`,
      [b.id, p.id, b.idFormation, b.intitule, statut === "A_PLANIFIER" && !listeAttente ? null : b.idSession, statut, listeAttente, p.service, annee, cout, horsEnveloppe, debut, fin, idCharge],
    );
    await tracer({ objet: "REALISATION", idObjet: rows[0].id, action: listeAttente ? "REALISATION_ATTENTE" : "REALISATION_ETAT", auteur: idCharge, nouvelle: statut }, c);
  }
  return { attente, sansSession };
}

/**
 * Décision sur un besoin : VALIDER (manager puis RH), COMPLEMENT ou REFUSER (commentaire obligatoire).
 * Validation RH : coût par participant obligatoire (planification), option « hors enveloppe ».
 */
export async function deciderBesoin(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const id = idPositif(texte(f, "besoin"));
  const decision = texte(f, "decision");
  const commentaire = texte(f, "commentaire").slice(0, 2000) || null;
  if (!id || !["VALIDER", "COMPLEMENT", "REFUSER"].includes(decision)) return echec("Décision invalide.");
  if (decision !== "VALIDER" && (!commentaire || commentaire.length < 5))
    return echec("Un commentaire est obligatoire pour refuser ou demander un complément.", { commentaire: "Commentaire obligatoire (5 caractères minimum)." });
  const b = await lireBesoin(id, a);
  if (!b) return echec("Besoin introuvable.");
  if (b.beneficiaires.some((x) => x.id === a.utilisateur.id)) return echec("Vous ne pouvez pas valider un besoin qui vous concerne.");

  // Étape : manager désigné sur un besoin soumis ; RH sur un besoin validé manager ou soumis sans premier valideur.
  const etapeManager = b.statut === "SOUMIS" && b.idValideurManager === a.utilisateur.id;
  const etapeRh = a.gestion && (b.statut === "VALIDE_MANAGER" || (b.statut === "SOUMIS" && b.idValideurManager === null));
  if (!etapeManager && !etapeRh) return echec("Ce besoin n’est pas à votre validation (ou a déjà été traité).");
  const cout = decimal(texte(f, "cout"));
  const horsEnveloppe = texte(f, "hors") === "1";
  if (etapeRh && decision === "VALIDER" && (cout === null || !Number.isFinite(cout) || cout < 0))
    return echec("Le coût estimé par participant est obligatoire avant la planification.", { cout: "Coût obligatoire (0 pour un module interne)." });

  // BS-34 (À VALIDER) : au-delà de 100 % de l'enveloppe, l'acceptation RH exige une dérogation motivée (sauf hors enveloppe).
  const params = await lireParametresFormation();
  const derogation = texte(f, "derogation") === "1";
  const motifDerogation = texte(f, "motifDerogation").slice(0, 500);
  let depasse: string[] = [];
  if (etapeRh && decision === "VALIDER" && !horsEnveloppe) {
    depasse = await depassements(await lireBeneficiaires(b.beneficiaires.map((x) => x.id)), cout, Number(aujourdhuiParis().slice(0, 4)));
    if (depasse.length && params.budgetDerogation && (!derogation || motifDerogation.length < 5))
      return echec(`Enveloppe dépassée : ${depasse.join(", ")}. Cochez la dérogation RH et motivez-la, ou suivez le montant hors enveloppe.`, {
        derogation: "Dérogation RH motivée obligatoire au-delà de 100 % (5 caractères minimum).",
      });
  }

  let nouveau: StatutBesoin;
  if (decision === "REFUSER") nouveau = "REFUSE";
  else if (decision === "COMPLEMENT") nouveau = "A_COMPLETER";
  else nouveau = etapeManager ? "VALIDE_MANAGER" : "ACCEPTE";

  const r = await transaction(async (c) => {
    const { rowCount } = await c.query(
      `update public.formation_besoins set statut = $2, updated_at = now(),
              complement_etape = case when $2 = 'A_COMPLETER' then $3 else null end,
              commentaire_manager = case when $3 = 'MANAGER' then coalesce($4, commentaire_manager) else commentaire_manager end,
              commentaire_rh = case when $3 = 'RH' then coalesce($4, commentaire_rh) else commentaire_rh end,
              cout_estime = coalesce($5, cout_estime), hors_enveloppe = $6, id_charge = case when $3 = 'RH' then $7 else id_charge end
        where id = $1 and statut = $8`,
      [id, nouveau, etapeManager ? "MANAGER" : "RH", commentaire, etapeRh ? cout : null, etapeRh ? horsEnveloppe : b.horsEnveloppe, a.utilisateur.id, b.statut],
    );
    if (!rowCount) throw new RefusMetier("Ce besoin a été modifié entre-temps : rechargez la page.");
    const miroir = MIROIR[nouveau];
    if (miroir) await c.query("update public.formation_demandes_inscription set statut = $2, updated_at = now() where id_besoin = $1", [id, miroir]);
    const action = { REFUSE: "BESOIN_REFUS", A_COMPLETER: "BESOIN_COMPLEMENT", VALIDE_MANAGER: "BESOIN_VALIDATION_MANAGER", ACCEPTE: "BESOIN_ACCEPTATION" }[nouveau as string]!;
    await tracer({ objet: "BESOIN", idObjet: id, action, auteur: a.utilisateur.id, ancienne: b.statut, nouvelle: nouveau, commentaire }, c);
    if (depasse.length && derogation && nouveau === "ACCEPTE")
      await tracer({ objet: "BESOIN", idObjet: id, action: "DEROGATION_BUDGET", auteur: a.utilisateur.id, nouvelle: depasse.join(", "), commentaire: motifDerogation || null }, c);
    const { attente, sansSession } = nouveau === "ACCEPTE" ? await creerRealisations(c, b, cout, a.utilisateur.id, horsEnveloppe, params.sessionCompleteAttente) : { attente: 0, sansSession: 0 };
    return { ok: true as const, attente, sansSession };
  });
  if (!r.ok) return r;

  const libelle = LIBELLES_STATUT_BESOIN[nouveau];
  const ton = nouveau === "REFUSE" ? "ROUGE" : nouveau === "A_COMPLETER" ? "ORANGE" : "VERT";
  // BS-44 : la décision RH est aussi notifiée au manager (premier valideur et manager direct des bénéficiaires).
  const concernes = [b.idDemandeur, ...b.beneficiaires.map((x) => x.id), ...(etapeRh ? [b.idValideurManager, ...(await managersDe(b.beneficiaires.map((x) => x.id)))] : [])];
  await notifier(concernes, ton, `Besoin de formation ${libelle.toLowerCase().replace(/\brh\b/g, "RH")} : ${b.intitule}`.slice(0, 120), lienBesoin(id), `${b.reference} « ${b.intitule} » : ${libelle}.${commentaire ? `\n\nCommentaire : ${commentaire}` : ""}`);
  if (nouveau === "VALIDE_MANAGER") {
    const rh = (await lireValideursRh()).map((v) => v.id);
    await notifier(rh, "ORANGE", `Besoin de formation à valider (RH) : ${b.intitule}`.slice(0, 120), lienBesoin(id), `${b.reference} a été validé par le manager.`);
  }
  let budget: string | null = null;
  if (decision === "VALIDER" && a.voirCouts) {
    const benef = await lireBeneficiaires(b.beneficiaires.map((x) => x.id));
    budget = await messageBudget(benef, etapeRh ? cout : b.coutEstime, Number(aujourdhuiParis().slice(0, 4)));
  }
  if (nouveau === "ACCEPTE" && !horsEnveloppe) await alerterSeuilsBudget(b.beneficiaires.map((x) => x.service), Number(aujourdhuiParis().slice(0, 4)));
  if (nouveau === "ACCEPTE") await rejouerAutomatismes();
  revalidatePath(CHEMIN);
  const message = [
    `Décision enregistrée : ${libelle}.`,
    nouveau === "ACCEPTE" ? "La formation passe en planification (onglet « Suivi »)." : null,
    r.attente ? `${r.attente} participant(s) placé(s) en liste d’attente (session complète).` : null,
    r.sansSession ? `Session complète : ${r.sansSession} participant(s) à planifier sur un autre créneau.` : null,
    depasse.length && derogation ? `Dérogation budgétaire RH tracée (${depasse.join(", ")}).` : null,
    horsEnveloppe ? "Montant suivi hors enveloppe (autre financement)." : budget,
  ];
  return { ok: true, message: message.filter(Boolean).join(" ") };
}

/** Export des besoins visibles (F2-26, Excel ou CSV), coûts selon les droits. */
/** Export conforme à l'écran (BS-43) : mêmes filtres que la liste ; le périmètre reste imposé côté serveur. */
export async function exporterBesoins(format: "xlsx" | "csv", perimetre: "mes" | "equipe" | "tous", filtres: FiltresBesoins = {}): Promise<Fichier> {
  const a = await lireAcces();
  if (perimetre === "tous" && !a.gestion) return { ok: false, erreur: "Export réservé à l’équipe formation." };
  if (perimetre === "equipe" && !a.manager) return { ok: false, erreur: "Export réservé aux managers." };
  const f = filtres ?? {};
  const texteOuNull = (v: unknown) => (typeof v === "string" && v.length <= 100 ? v : null);
  const besoins = await lireBesoins(a, perimetre, {
    statut: f.statut ?? null,
    service: texteOuNull(f.service),
    manager: Number.isInteger(f.manager) ? f.manager : null,
    priorite: texteOuNull(f.priorite),
    source: texteOuNull(f.source),
    competence: texteOuNull(f.competence),
    du: typeof f.du === "string" && DATE_ISO.test(f.du) ? f.du : null,
    au: typeof f.au === "string" && DATE_ISO.test(f.au) ? f.au : null,
  });
  const couts = perimetre !== "mes" && a.voirCouts;
  const entetes = ["Référence", "Formation", "Bénéficiaires", "Services", "Statut", "Source", "Motif", "Priorité", "Compétence", "Demandeur", "Soumis le", ...(couts ? ["Coût estimé / participant (€)"] : [])];
  const lignes = besoins.map((b) => [
    b.reference,
    b.intitule,
    b.beneficiaires.map((x) => x.nom).join(", "),
    [...new Set(b.beneficiaires.map((x) => libelleService(x.service)))].join(", "),
    LIBELLES_STATUT_BESOIN[b.statut],
    SOURCES_BESOIN[b.source],
    MOTIFS_BESOIN[b.motif],
    PRIORITES[b.priorite],
    b.competence ?? "",
    b.demandeur,
    b.soumisLe?.slice(0, 10) ?? "",
    ...(couts ? [b.coutEstime] : []),
  ]);
  await tracer({ objet: "EXPORT", idObjet: a.utilisateur.id, action: "EXPORT_SUIVI", auteur: a.utilisateur.id, nouvelle: `Besoins ${format.toUpperCase()} : ${lignes.length}` });
  return fichierTableau("besoins-formation", "Besoins", entetes, lignes, format);
}
