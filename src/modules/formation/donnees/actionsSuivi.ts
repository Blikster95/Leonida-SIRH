"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { db } from "@/core/db";
import { aujourdhuiParis, DATE_ISO, idPositif } from "@/core/outils";
import { alerterSeuilsBudget, managersDe } from "./alertesBudget";
import { rejouerAutomatismes } from "./automatismes";
import { lireAcces, lireValideursRh } from "./droits";
import { lireFichiers } from "./fichier";
import { lireParametresFormation } from "./parametres";
import { fichierTableau, type Fichier } from "./export";
import { tracer } from "./historique";
import { notifier } from "./notifications";
import { libelleService } from "./services";
import { lireEnveloppes, lireRealisations, lireServicesEquipe, placesLibres, type FiltresRealisations } from "./suivi";
import { decimal, echec, RefusMetier, texte, transaction } from "./transaction";
import type { EtatAction } from "./types";
import { LIBELLES_JAUGE, LIBELLES_STATUT_REALISATION, NATURES_JUSTIFICATIF, PRESENCES, type NatureJustificatif, type Presence, type StatutRealisation } from "./typesSuivi";

/*
 * Lot 2 – Planification et suivi (F2-10 à F2-19) et budget (F2-20 à F2-27).
 * États : À planifier → Planifié → En cours → Terminé ; Annulé et Reporté avec motif obligatoire (RG-05).
 * Chaque changement est daté et tracé. Une formation terminée ne modifie jamais les notes de compétences (Lot 3).
 */

const CHEMIN = "/formation";
const lienSuivi = "/formation?onglet=suivi";

type LigneR = { id: number; statut: StatutRealisation; collab: number; session: number | null; attente: boolean; interne: boolean; intitule: string; cout: number | null };
async function verrouiller(c: PoolClient, id: number): Promise<LigneR> {
  const { rows } = await c.query<LigneR>(
    `select r.id::int as id, r.statut, r.id_collaborateur as collab, r.id_session::int as session, r.liste_attente as attente,
            coalesce(f.module_interne, false) as interne, r.intitule, r.cout_prevu::float8 as cout
       from public.formation_realisations r left join public.formation_formations f on f.id = r.id_formation where r.id = $1 for update of r`,
    [id],
  );
  if (!rows[0]) throw new RefusMetier("Formation planifiée introuvable.");
  return rows[0];
}

/** Libère une place : le premier de la liste d'attente de la session passe en « Planifié » (point 8). */
async function promouvoirAttente(c: PoolClient, idSession: number, auteur: number): Promise<{ collab: number; intitule: string } | null> {
  if ((await placesLibres(c, idSession)) <= 0) return null;
  const { rows } = await c.query<{ id: number; collab: number; intitule: string }>(
    `update public.formation_realisations r set liste_attente = false, statut = 'PLANIFIE', planifie_le = now(), updated_at = now(),
            date_debut = s.date_debut, date_fin_prevue = s.date_fin, annee_budget = extract(year from s.date_debut)::int
       from public.formation_sessions s
      where s.id = r.id_session and r.id = (select id from public.formation_realisations where id_session = $1 and liste_attente
                                              and statut in ('A_PLANIFIER', 'REPORTE') order by created_at, id limit 1)
      returning r.id::int as id, r.id_collaborateur as collab, r.intitule`,
    [idSession],
  );
  if (!rows[0]) return null;
  await tracer({ objet: "REALISATION", idObjet: rows[0].id, action: "REALISATION_PROMOTION", auteur, nouvelle: "PLANIFIE" }, c);
  return rows[0];
}

/**
 * Planifie une ou plusieurs formations (regroupement des besoins sur une session, F2-11) : session du catalogue ou
 * dates libres (hors catalogue). Coût obligatoire avant planification ; session complète → liste d'attente.
 */
export async function planifierRealisations(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  if (!a.gestion) return echec("Planification réservée à l’équipe formation.");
  const ids = [...new Set(f.getAll("realisations").map((v) => idPositif(String(v))).filter((v): v is number => !!v))];
  const idSession = texte(f, "session") ? idPositif(texte(f, "session")) : null;
  const debut = texte(f, "debut") || null;
  const fin = texte(f, "fin") || null;
  const cout = decimal(texte(f, "cout"));
  const idCharge = texte(f, "charge") ? idPositif(texte(f, "charge")) : a.utilisateur.id;
  const params = await lireParametresFormation();
  const erreurs: Record<string, string> = {};
  const equipe = await lireValideursRh();
  if (!idCharge || !equipe.some((x) => x.id === idCharge)) erreurs.charge = "Chargé de formation invalide (membre de l’équipe formation).";
  if (!ids.length) erreurs.realisations = "Sélectionnez au moins une ligne à planifier.";
  if (!idSession && !debut) erreurs.debut = "Choisissez une session ou une date de début.";
  if (debut && !DATE_ISO.test(debut)) erreurs.debut = "Date invalide.";
  if (fin && (!DATE_ISO.test(fin) || (debut && fin < debut))) erreurs.fin = "La fin doit suivre le début.";
  if (cout !== null && (!Number.isFinite(cout) || cout < 0)) erreurs.cout = "Montant invalide.";
  if (Object.keys(erreurs).length) return echec("La planification n’est pas complète.", erreurs);

  const r = await transaction(async (c) => {
    let dDebut = debut;
    let dFin = fin;
    let idFormationSession: number | null = null;
    if (idSession) {
      const { rows } = await c.query<{ debut: string; fin: string; formation: number; annulee: boolean }>(
        "select date_debut::text as debut, date_fin::text as fin, id_formation::int as formation, annulee from public.formation_sessions where id = $1",
        [idSession],
      );
      if (!rows[0] || rows[0].annulee) throw new RefusMetier("Session introuvable ou annulée.");
      dDebut = rows[0].debut;
      dFin = rows[0].fin;
      idFormationSession = rows[0].formation;
    }
    const notifies: { collab: number; intitule: string; attente: boolean }[] = [];
    for (const id of ids) {
      const l = await verrouiller(c, id);
      if (!["A_PLANIFIER", "REPORTE", "PLANIFIE"].includes(l.statut)) throw new RefusMetier(`« ${l.intitule} » ne peut plus être planifiée (${LIBELLES_STATUT_REALISATION[l.statut]}).`);
      const coutFinal = cout ?? l.cout;
      if (coutFinal === null) throw new RefusMetier(`Le coût de « ${l.intitule} » est obligatoire avant la planification.`);
      if (idFormationSession) {
        const { rows } = await c.query<{ f: number | null }>("select id_formation::int as f from public.formation_realisations where id = $1", [id]);
        if (rows[0]?.f && rows[0].f !== idFormationSession) throw new RefusMetier(`« ${l.intitule} » ne correspond pas à la formation de cette session.`);
      }
      // Libère l'éventuelle place occupée sur l'ancienne session avant de réserver la nouvelle.
      await c.query("update public.formation_realisations set id_session = null, liste_attente = false where id = $1", [id]);
      const attente = idSession ? (await placesLibres(c, idSession)) <= 0 : false;
      // BS-21 (À VALIDER) : par défaut, une session complète refuse l’inscription.
      if (attente && !params.sessionCompleteAttente) throw new RefusMetier(`Session complète : « ${l.intitule} » ne peut pas y être inscrite. Choisissez un autre créneau.`);
      await c.query(
        `update public.formation_realisations set id_session = $2, statut = $3, liste_attente = $4, date_debut = $5, date_fin_prevue = $6,
                cout_prevu = $7, annee_budget = extract(year from $5::date)::int, planifie_le = case when $3 = 'PLANIFIE' then now() else planifie_le end,
                id_charge = $8, rappel_debut_le = null, rappel_fin_le = null, motif_arret = null, updated_at = now()
          where id = $1`,
        [id, idSession, attente ? "A_PLANIFIER" : "PLANIFIE", attente, dDebut, dFin, coutFinal, idCharge],
      );
      if (idCharge !== a.utilisateur.id) await tracer({ objet: "REALISATION", idObjet: id, action: "AFFECTATION_CHARGE", auteur: a.utilisateur.id, nouvelle: String(idCharge) }, c);
      await tracer({ objet: "REALISATION", idObjet: id, action: attente ? "REALISATION_ATTENTE" : "REALISATION_PLANIFICATION", auteur: a.utilisateur.id, ancienne: l.statut, nouvelle: attente ? "Liste d’attente" : `Planifié le ${dDebut}` }, c);
      if (l.session && l.session !== idSession) await promouvoirAttente(c, l.session, a.utilisateur.id);
      notifies.push({ collab: l.collab, intitule: l.intitule, attente });
    }
    return { ok: true as const, notifies, dDebut };
  });
  if (!r.ok) return r;
  const planifies = r.notifies.filter((x) => !x.attente);
  for (const n of planifies)
    await notifier([n.collab], "VERT", `Formation planifiée : ${n.intitule}`.slice(0, 120), lienSuivi, `« ${n.intitule} » est planifiée à partir du ${r.dDebut}.`);
  // Une seule notification par manager et par formation, quel que soit le nombre de ses collaborateurs inscrits.
  for (const intitule of new Set(planifies.map((n) => n.intitule))) {
    const equipe = planifies.filter((n) => n.intitule === intitule).map((n) => n.collab);
    await notifier(await managersDe(equipe), "VERT", `Formation planifiée pour votre équipe : ${intitule}`.slice(0, 120), "/formation?onglet=suivi&vue=equipe", `« ${intitule} » est planifiée à partir du ${r.dDebut} (${equipe.length} participant(s) de vos équipes).`);
  }
  const attente = r.notifies.filter((x) => x.attente).length;
  if (idCharge !== a.utilisateur.id)
    await notifier([idCharge], "ORANGE", `Formations à suivre : ${r.notifies.length} participant(s)`, "/formation?onglet=suivi&vue=pilotage", "Vous êtes désigné(e) chargé(e) de formation pour ces participants (suivi, présence, clôture).");
  const { rows: services } = await db().query<{ s: string }>("select distinct code_service as s from public.formation_realisations where id = any($1)", [ids]);
  await alerterSeuilsBudget(services.map((x) => x.s), Number(String(r.dDebut).slice(0, 4)));
  await rejouerAutomatismes();
  revalidatePath(CHEMIN);
  return { ok: true, message: `${r.notifies.length - attente} formation(s) planifiée(s).${attente ? ` ${attente} en liste d’attente (session complète).` : ""}` };
}

/** Changement d'état (RH) : En cours, Terminé (présence, coût réel, résultat), Annulé ou Reporté (motif obligatoire). */
export async function changerEtatRealisation(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  const id = idPositif(texte(f, "realisation"));
  const etat = texte(f, "etat") as StatutRealisation;
  const motif = texte(f, "motif").slice(0, 500) || null;
  const presence = (texte(f, "presence") || null) as Presence | null;
  const coutReel = decimal(texte(f, "coutReel"));
  const resultat = texte(f, "resultat").slice(0, 500) || null;
  const certification = texte(f, "certification") === "" ? null : texte(f, "certification") === "1";
  if (!id || !["EN_COURS", "TERMINE", "ANNULE", "REPORTE"].includes(etat)) return echec("Changement d’état invalide.");
  if ((etat === "ANNULE" || etat === "REPORTE") && (!motif || motif.length < 3)) return echec("Le motif est obligatoire.", { motif: "Motif obligatoire (3 caractères minimum)." });
  if (presence && !(presence in PRESENCES)) return echec("Présence invalide.");
  if (coutReel !== null && (!Number.isFinite(coutReel) || coutReel < 0)) return echec("Coût réel invalide.", { coutReel: "Montant invalide." });

  const r = await transaction(async (c) => {
    const l = await verrouiller(c, id);
    // Le salarié clôt lui-même un module e-learning interne ; le reste est mis à jour par l'équipe formation (F2-14).
    const parSalarie = !a.gestion && l.collab === a.utilisateur.id && l.interne && etat === "TERMINE";
    if (!a.gestion && !parSalarie) throw new RefusMetier("Mise à jour réservée à l’équipe formation.");
    const transitions: Record<StatutRealisation, StatutRealisation[]> = {
      A_PLANIFIER: ["ANNULE", "REPORTE"],
      PLANIFIE: ["EN_COURS", "TERMINE", "ANNULE", "REPORTE"],
      EN_COURS: ["TERMINE", "ANNULE", "REPORTE"],
      REPORTE: ["ANNULE"],
      TERMINE: [],
      ANNULE: [],
    };
    if (!transitions[l.statut].includes(etat)) throw new RefusMetier(`Passage impossible de « ${LIBELLES_STATUT_REALISATION[l.statut]} » à « ${LIBELLES_STATUT_REALISATION[etat]} ».`);
    await c.query(
      `update public.formation_realisations set statut = $2, updated_at = now(),
              debut_le = case when $2 in ('EN_COURS', 'TERMINE') then coalesce(debut_le, now()) else debut_le end,
              termine_le = case when $2 = 'TERMINE' then now() else termine_le end,
              annule_le = case when $2 in ('ANNULE', 'REPORTE') then now() else annule_le end,
              motif_arret = coalesce($3, motif_arret), presence = coalesce($4, presence), cout_reel = coalesce($5, cout_reel),
              resultat = coalesce($6, resultat), certification_obtenue = coalesce($7, certification_obtenue),
              liste_attente = case when $2 in ('ANNULE', 'REPORTE') then false else liste_attente end,
              id_session = case when $2 in ('ANNULE', 'REPORTE') then null else id_session end
        where id = $1`,
      [id, etat, motif, presence, coutReel, resultat, certification],
    );
    await tracer({ objet: "REALISATION", idObjet: id, action: "REALISATION_ETAT", auteur: a.utilisateur.id, ancienne: l.statut, nouvelle: etat, commentaire: motif }, c);
    const promu = (etat === "ANNULE" || etat === "REPORTE") && l.session && !l.attente ? await promouvoirAttente(c, l.session, a.utilisateur.id) : null;
    return { ok: true as const, l, promu };
  });
  if (!r.ok) return r;
  if (etat === "ANNULE" || etat === "REPORTE") {
    const libelle = etat === "ANNULE" ? "annulée" : "reportée";
    await notifier([r.l.collab], "ORANGE", `Formation ${libelle} : ${r.l.intitule}`.slice(0, 120), lienSuivi, `Motif : ${motif}`);
    await notifier(await managersDe([r.l.collab]), "ORANGE", `Formation ${libelle} (équipe) : ${r.l.intitule}`.slice(0, 120), "/formation?onglet=suivi&vue=equipe", `Motif : ${motif}`);
  }
  if (r.promu) await notifier([r.promu.collab], "VERT", `Place libérée : ${r.promu.intitule}`.slice(0, 120), lienSuivi, "Une place s’est libérée : votre formation est planifiée.");
  if (r.promu) await rejouerAutomatismes();
  revalidatePath(CHEMIN);
  return { ok: true, message: `État mis à jour : ${LIBELLES_STATUT_REALISATION[etat]}.${r.promu ? " Le premier de la liste d’attente a été planifié." : ""}` };
}

// --- Justificatifs (BS-25, BS-26) : attestation, émargement, certificat, déposés par l'équipe formation ---------
export async function ajouterJustificatif(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  if (!a.gestion) return echec("Dépôt réservé à l’équipe formation.");
  const id = idPositif(texte(f, "realisation"));
  const nature = (texte(f, "nature") || "ATTESTATION") as NatureJustificatif;
  if (!id || !(nature in NATURES_JUSTIFICATIF)) return echec("Justificatif invalide.");
  const p = await lireParametresFormation();
  const { fichiers, erreur } = await lireFichiers(f, { tailleMaxKo: p.pjTailleMaxKo, formats: p.pjFormats, maxFichiers: 3 });
  if (erreur) return echec(erreur, { supports: erreur });
  if (!fichiers.length) return echec("Choisissez un fichier.", { supports: "Choisissez un fichier." });
  const r = await transaction(async (c) => {
    const l = await verrouiller(c, id);
    const { rows } = await c.query<{ n: number }>("select count(*)::int as n from public.formation_justificatifs where id_realisation = $1", [id]);
    if (rows[0].n + fichiers.length > 10) throw new RefusMetier("10 justificatifs au maximum par formation.");
    for (const x of fichiers)
      await c.query(
        "insert into public.formation_justificatifs (id_realisation, nature, nom_fichier, type_mime, taille, contenu, id_auteur) values ($1, $2, $3, $4, $5, $6, $7)",
        [id, nature, x.nom, x.type, x.contenu.length, x.contenu, a.utilisateur.id],
      );
    await tracer({ objet: "REALISATION", idObjet: id, action: "JUSTIFICATIF_AJOUT", auteur: a.utilisateur.id, nouvelle: `${NATURES_JUSTIFICATIF[nature]} : ${fichiers.map((x) => x.nom).join(", ")}` }, c);
    return { ok: true as const, message: `Justificatif ajouté pour ${l.intitule}.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

export async function supprimerJustificatif(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  if (!a.gestion) return echec("Suppression réservée à l’équipe formation.");
  const id = idPositif(texte(f, "justificatif"));
  if (!id) return echec("Justificatif invalide.");
  const r = await transaction(async (c) => {
    const { rows } = await c.query<{ r: number; nom: string }>("delete from public.formation_justificatifs where id = $1 returning id_realisation::int as r, nom_fichier as nom", [id]);
    if (!rows[0]) throw new RefusMetier("Justificatif introuvable.");
    await tracer({ objet: "REALISATION", idObjet: rows[0].r, action: "JUSTIFICATIF_SUPPRESSION", auteur: a.utilisateur.id, ancienne: rows[0].nom }, c);
    return { ok: true as const, message: `« ${rows[0].nom} » supprimé.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** Contenu d'un justificatif : équipe formation, ou le salarié concerné (ses propres attestations). */
export async function lireJustificatif(id: number): Promise<{ ok: true; nom: string; type: string; base64: string } | { ok: false; erreur: string }> {
  const a = await lireAcces();
  if (!idPositif(id)) return { ok: false, erreur: "Justificatif invalide." };
  const { rows } = await db().query<{ nom: string; type: string; contenu: Buffer; collab: number }>(
    `select j.nom_fichier as nom, j.type_mime as type, j.contenu, r.id_collaborateur as collab
       from public.formation_justificatifs j join public.formation_realisations r on r.id = j.id_realisation where j.id = $1`,
    [id],
  );
  if (!rows[0] || (!a.gestion && rows[0].collab !== a.utilisateur.id)) return { ok: false, erreur: "Justificatif introuvable ou non autorisé." };
  await tracer({ objet: "CONSULTATION", idObjet: rows[0].collab, action: "CONSULTATION_JUSTIFICATIF", auteur: a.utilisateur.id, nouvelle: rows[0].nom });
  return { ok: true, nom: rows[0].nom, type: rows[0].type, base64: rows[0].contenu.toString("base64") };
}

/** Enveloppe annuelle d'une équipe (Responsable RH, chargé SIRH, F2-20). */
export async function enregistrerEnveloppe(_p: EtatAction, f: FormData): Promise<EtatAction> {
  const a = await lireAcces();
  if (!a.enveloppes) return echec("Modification réservée au Responsable RH et au chargé de SIRH.");
  const service = texte(f, "service");
  const annee = Number(texte(f, "annee"));
  const montant = decimal(texte(f, "montant"));
  if (!service || !Number.isInteger(annee) || annee < 2020 || annee > 2100) return echec("Équipe ou année invalide.");
  if (montant === null || !Number.isFinite(montant) || montant < 0 || montant > 100_000_000) return echec("Montant invalide.", { montant: "Montant en euros, positif." });
  const r = await transaction(async (c) => {
    const { rows } = await c.query<{ ancien: number | null }>("select montant::float8 as ancien from public.formation_budgets where code_service = $1 and annee = $2", [service, annee]);
    await c.query(
      `insert into public.formation_budgets (code_service, annee, montant, modifie_par) values ($1, $2, $3, $4)
       on conflict (code_service, annee) do update set montant = excluded.montant, modifie_par = excluded.modifie_par, modifie_le = now()`,
      [service, annee, montant, a.utilisateur.id],
    );
    await tracer({ objet: "BUDGET", idObjet: annee, action: "BUDGET", auteur: a.utilisateur.id, ancienne: rows[0] ? `${service} : ${rows[0].ancien} €` : null, nouvelle: `${service} : ${montant} €` }, c);
    return { ok: true as const, message: `Enveloppe ${libelleService(service)} ${annee} enregistrée.` };
  });
  revalidatePath(CHEMIN);
  return r;
}

/** Export des formations planifiées et suivies (F2-26) selon le périmètre ; coûts selon les droits. */
/** Export conforme à l'écran (BS-43) : mêmes filtres que la liste affichée ; le périmètre reste imposé côté serveur. */
export async function exporterRealisations(format: "xlsx" | "csv", perimetre: "mes" | "equipe" | "tous" | "budget", annee: number, filtres: FiltresRealisations = {}): Promise<Fichier> {
  const a = await lireAcces();
  if ((perimetre === "tous" && !a.gestion) || (perimetre === "budget" && !a.budget) || (perimetre === "equipe" && !a.manager)) return { ok: false, erreur: "Export non autorisé." };
  const f = filtres ?? {};
  const lignesR = await lireRealisations(a, perimetre, {
    annee: f.annee === null ? null : Number.isInteger(annee) ? annee : null,
    statut: f.statut ?? null,
    collaborateur: Number.isInteger(f.collaborateur) ? f.collaborateur : null,
    service: typeof f.service === "string" ? f.service : null,
    theme: Number.isInteger(f.theme) ? f.theme : null,
    source: typeof f.source === "string" ? f.source : null,
    du: typeof f.du === "string" && DATE_ISO.test(f.du) ? f.du : null,
    au: typeof f.au === "string" && DATE_ISO.test(f.au) ? f.au : null,
    attente: f.attente === true ? true : undefined,
  });
  const couts = perimetre !== "mes" && a.voirCouts;
  const entetes = ["Salarié", "Équipe", "Formation", "État", "Liste d’attente", "Début", "Fin prévue", "Terminé le", "Motif", "Présence", ...(couts ? ["Coût prévu (€)", "Coût réel (€)", "Hors enveloppe"] : [])];
  const lignes = lignesR.map((r) => [
    r.salarie,
    libelleService(r.codeService),
    r.intitule,
    LIBELLES_STATUT_REALISATION[r.statut],
    r.listeAttente ? "Oui" : "",
    r.dateDebut ?? "",
    r.dateFinPrevue ?? "",
    r.termineLe?.slice(0, 10) ?? "",
    r.motifArret ?? "",
    r.presence ? PRESENCES[r.presence] : "",
    ...(couts ? [r.coutPrevu, r.coutReel, r.horsEnveloppe ? "Oui" : ""] : []),
  ]);
  await tracer({ objet: "EXPORT", idObjet: a.utilisateur.id, action: "EXPORT_SUIVI", auteur: a.utilisateur.id, nouvelle: `Suivi ${format.toUpperCase()} : ${lignes.length}` });
  return fichierTableau("suivi-formations", "Suivi", entetes, lignes, format);
}

/** Export des enveloppes (manager : ses équipes ; profils budget : toutes). */
export async function exporterBudget(format: "xlsx" | "csv", annee: number): Promise<Fichier> {
  const a = await lireAcces();
  if (!a.budget && !a.manager) return { ok: false, erreur: "Export non autorisé." };
  if (!a.voirCouts) return { ok: false, erreur: "Les coûts ne sont pas visibles pour votre profil." };
  const an = Number.isInteger(annee) ? annee : Number(aujourdhuiParis().slice(0, 4));
  const enveloppes = await lireEnveloppes(an, a.budget ? undefined : await lireServicesEquipe(a.utilisateur.id));
  const entetes = ["Équipe", "Année", "Enveloppe (€)", "Report N-1 (€)", "Disponible (€)", "Planifié (€)", "En cours (€)", "Réalisé (€)", "Consommé (€)", "Solde (€)", "Consommation (%)", "Jauge", "Hors enveloppe (€)"];
  const lignes = enveloppes.map((e) => [e.service, e.annee, e.montant, e.report, e.disponible, e.prevu, e.enCours, e.realise, e.consomme, e.solde, e.pourcentage, LIBELLES_JAUGE[e.etat], e.horsEnveloppe]);
  await tracer({ objet: "EXPORT", idObjet: a.utilisateur.id, action: "EXPORT_SUIVI", auteur: a.utilisateur.id, nouvelle: `Budget ${an} ${format.toUpperCase()}` });
  return fichierTableau(`budget-formation-${an}`, "Budget", entetes, lignes, format);
}
