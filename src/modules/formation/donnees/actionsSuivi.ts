"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { aujourdhuiParis, DATE_ISO, idPositif } from "@/core/outils";
import { lireAcces } from "./droits";
import { fichierTableau, type Fichier } from "./export";
import { tracer } from "./historique";
import { notifier } from "./notifications";
import { libelleService } from "./services";
import { lireEnveloppes, lireRealisations, lireServicesEquipe, placesLibres } from "./suivi";
import { decimal, echec, RefusMetier, texte, transaction } from "./transaction";
import type { EtatAction } from "./types";
import { LIBELLES_JAUGE, LIBELLES_STATUT_REALISATION, PRESENCES, type Presence, type StatutRealisation } from "./typesSuivi";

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
  const erreurs: Record<string, string> = {};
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
      await c.query(
        `update public.formation_realisations set id_session = $2, statut = $3, liste_attente = $4, date_debut = $5, date_fin_prevue = $6,
                cout_prevu = $7, annee_budget = extract(year from $5::date)::int, planifie_le = case when $3 = 'PLANIFIE' then now() else planifie_le end,
                id_charge = $8, rappel_debut_le = null, rappel_fin_le = null, motif_arret = null, updated_at = now()
          where id = $1`,
        [id, idSession, attente ? "A_PLANIFIER" : "PLANIFIE", attente, dDebut, dFin, coutFinal, a.utilisateur.id],
      );
      await tracer({ objet: "REALISATION", idObjet: id, action: attente ? "REALISATION_ATTENTE" : "REALISATION_PLANIFICATION", auteur: a.utilisateur.id, ancienne: l.statut, nouvelle: attente ? "Liste d’attente" : `Planifié le ${dDebut}` }, c);
      if (l.session && l.session !== idSession) await promouvoirAttente(c, l.session, a.utilisateur.id);
      notifies.push({ collab: l.collab, intitule: l.intitule, attente });
    }
    return { ok: true as const, notifies, dDebut };
  });
  if (!r.ok) return r;
  for (const n of r.notifies.filter((x) => !x.attente))
    await notifier([n.collab], "VERT", `Formation planifiée : ${n.intitule}`.slice(0, 120), lienSuivi, `« ${n.intitule} » est planifiée à partir du ${r.dDebut}.`);
  const attente = r.notifies.filter((x) => x.attente).length;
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
  if (etat === "ANNULE" || etat === "REPORTE")
    await notifier([r.l.collab], "ORANGE", `Formation ${LIBELLES_STATUT_REALISATION[etat].toLowerCase()} : ${r.l.intitule}`.slice(0, 120), lienSuivi, `Motif : ${motif}`);
  if (r.promu) await notifier([r.promu.collab], "VERT", `Place libérée : ${r.promu.intitule}`.slice(0, 120), lienSuivi, "Une place s’est libérée : votre formation est planifiée.");
  revalidatePath(CHEMIN);
  return { ok: true, message: `État mis à jour : ${LIBELLES_STATUT_REALISATION[etat]}.${r.promu ? " Le premier de la liste d’attente a été planifié." : ""}` };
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
export async function exporterRealisations(format: "xlsx" | "csv", perimetre: "mes" | "equipe" | "tous" | "budget", annee: number): Promise<Fichier> {
  const a = await lireAcces();
  if ((perimetre === "tous" && !a.gestion) || (perimetre === "budget" && !a.budget) || (perimetre === "equipe" && !a.manager)) return { ok: false, erreur: "Export non autorisé." };
  const lignesR = await lireRealisations(a, perimetre, { annee: Number.isInteger(annee) ? annee : null });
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
