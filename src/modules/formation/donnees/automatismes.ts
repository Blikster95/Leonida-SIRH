import "server-only";
import { after } from "next/server";
import { db } from "@/core/db";
import { aujourdhuiParis } from "@/core/outils";
import { apresReponseUneFoisParJour, uneFoisParJour } from "@/core/outils/quotidien";
import { managersDe } from "./alertesBudget";
import { lireValideursRh } from "./droits";
import { tracer } from "./historique";
import { notifier } from "./notifications";
import { lireParametresFormation } from "./parametres";
import { lirePropositionsARelancer } from "./propositions";
import { LIBELLES_STATUT_PROPOSITION } from "./types";

/*
 * Automatismes du module, déclenchés par son ouverture (idempotents, sans planificateur externe), une fois par jour et par instance :
 *   - AVANT l'affichage, car les états, filtres et indicateurs en dépendent : module e-learning interne planifié dont la date est
 *     atteinte → « En cours » (F2-14) ;
 *   - APRÈS l'envoi de la page, car ils n'envoient que des notifications : rappel au salarié N jours avant le début (F2-19, paramètre
 *     `rappel_debut_jours`), rappels de clôture et de notes en attente, relance des propositions en retard (F1-26).
 * Une action qui planifie ou déplace une formation les rejoue aussitôt (`rejouerAutomatismes`), sans attendre le lendemain.
 * Un échec n'empêche jamais l'affichage du module. Rien ici ne lit la session : interdit après la réponse.
 */

/** À l'ouverture du module. `gestion` : équipe formation, seule à déclencher les relances, tracées à son nom. */
export async function lancerAutomatismes(auteur: number, gestion: boolean) {
  apresReponseUneFoisParJour("formation-rappels", envoyerRappels);
  if (gestion) apresReponseUneFoisParJour("formation-relances", () => relancerPropositions(auteur));
  await uneFoisParJour("formation-demarrages", demarrerModulesEchus);
}

/** Après une planification ou un changement de date, dans la Server Action : le passage du jour a peut-être déjà eu lieu. */
export async function rejouerAutomatismes() {
  const signaler = (e: unknown) => console.error("Automatismes Formation impossibles :", e instanceof Error ? e.message : e);
  after(() => envoyerRappels().catch(signaler));
  await demarrerModulesEchus().catch(signaler);
}

async function demarrerModulesEchus() {
  const { rows: demarres } = await db().query<{ id: number }>(
    `update public.formation_realisations r set statut = 'EN_COURS', debut_le = now(), updated_at = now()
       from public.formation_formations f
      where f.id = r.id_formation and f.module_interne and r.statut = 'PLANIFIE' and r.date_debut <= $1::date
      returning r.id::int as id`,
    [aujourdhuiParis()],
  );
  const systeme = demarres.length ? ((await lireValideursRh())[0]?.id ?? null) : null;
  if (systeme) for (const r of demarres) await tracer({ objet: "REALISATION", idObjet: r.id, action: "REALISATION_ETAT", auteur: systeme, ancienne: "PLANIFIE", nouvelle: "EN_COURS", commentaire: "Démarrage automatique (module interne)" });
}

async function envoyerRappels() {
  const jour = aujourdhuiParis();
  const p = await lireParametresFormation();
  const { rows: aRappeler } = await db().query<{ id: number; collab: number; intitule: string; debut: string }>(
    `update public.formation_realisations set rappel_debut_le = now()
      where statut = 'PLANIFIE' and not liste_attente and rappel_debut_le is null and date_debut is not null
        and date_debut > $1::date and date_debut <= $1::date + make_interval(days => $2::int)
      returning id::int as id, id_collaborateur as collab, intitule, date_debut::text as debut`,
    [jour, p.rappelDebutJours],
  );
  for (const r of aRappeler) {
    await notifier([r.collab], "VERT", `Rappel : formation le ${r.debut}`, "/formation?onglet=suivi", `Votre formation « ${r.intitule} » commence le ${r.debut}.`);
    await notifier(await managersDe([r.collab]), "VERT", `Rappel équipe : formation le ${r.debut}`, "/formation?onglet=suivi&vue=equipe", `« ${r.intitule} » commence le ${r.debut} pour un membre de votre équipe.`);
  }

  const { rows: aCloturer } = await db().query<{ id: number; charge: number | null; intitule: string }>(
    `update public.formation_realisations r set rappel_fin_le = now()
       from public.formation_realisations x left join public.formation_formations f on f.id = x.id_formation
      where x.id = r.id and r.statut in ('PLANIFIE', 'EN_COURS') and r.rappel_fin_le is null and not coalesce(f.module_interne, false)
        and coalesce(r.date_fin_prevue, r.date_debut) < $1::date
      returning r.id::int as id, r.id_charge as charge, r.intitule`,
    [jour],
  );
  // Lot 3 (RC-48) : rappel des propositions de notes en attente depuis plus de `delai_validation_jours`, au valideur
  // désigné (manager), à l'auteur et aux RH ; renouvelé au plus une fois par délai.
  const { rows: notesEnAttente } = await db().query<{ id: number; valideur: number | null; auteur: number; statut: string }>(
    `update public.formation_notes_demandes set rappel_le = now()
      where statut in ('EN_ATTENTE_MANAGER', 'EN_ATTENTE_RH') and updated_at < now() - make_interval(days => $1::int)
        and (rappel_le is null or rappel_le < now() - make_interval(days => $1::int))
      returning id::int as id, id_valideur_manager as valideur, id_auteur as auteur, statut`,
    [p.delaiValidationJours],
  );
  if (notesEnAttente.length) {
    const rh = (await lireValideursRh()).map((v) => v.id);
    const managers = notesEnAttente.flatMap((n) => (n.statut === "EN_ATTENTE_MANAGER" ? [n.valideur] : [n.auteur]));
    await notifier([...rh, ...managers], "ORANGE", `Rappel : ${notesEnAttente.length} note(s) de compétences en attente`, "/formation?onglet=competences&vue=validations", `Des propositions de notes attendent une validation depuis plus de ${p.delaiValidationJours} jour(s) (campagne d’entretiens).`);
  }

  if (aCloturer.length) {
    const rh = (await lireValideursRh()).map((v) => v.id);
    const charges = [...new Set(aCloturer.map((r) => r.charge).filter((x): x is number => !!x))];
    await notifier(charges.length ? charges : rh, "ORANGE", `${aCloturer.length} formation(s) à clôturer`, "/formation?onglet=suivi&vue=pilotage&statut=EN_COURS", "Des formations ont dépassé leur date de fin sans être clôturées (présence, coût réel, résultat).");
  }
}

/**
 * Relance (F1-26) : sans action après le délai paramétré (jours ouvrés), le valideur attendu et le responsable
 * formation sont notifiés, une fois par délai écoulé. Le retard affiché est calculé à la lecture : il n'attend pas la relance.
 */
async function relancerPropositions(auteur: number) {
  const enRetard = await lirePropositionsARelancer();
  if (!enRetard.length) return;
  const rh = await lireValideursRh();
  const responsables = rh.filter((v) => v.role === "RESPONSABLE").map((v) => v.id);
  for (const p of enRetard) {
    const { rowCount } = await db().query("update public.formation_propositions set relance_le = now() where id = $1 and (relance_le is null or relance_le < now() - interval '1 hour')", [p.id]);
    if (!rowCount) continue;
    await tracer({ objet: "PROPOSITION", idObjet: p.id, action: "RELANCE", auteur, nouvelle: LIBELLES_STATUT_PROPOSITION[p.statut] });
    const attendus = p.idValideur ? [p.idValideur] : rh.map((v) => v.id);
    await notifier([...attendus, ...responsables], "ROUGE", `Validation en retard : ${p.titre}`, `/formation?onglet=propositions&proposition=${p.id}`, `La proposition ${p.reference} attend une action depuis plus du délai prévu (${LIBELLES_STATUT_PROPOSITION[p.statut]}).`);
  }
}
