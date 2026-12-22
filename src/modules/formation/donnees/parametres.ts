import "server-only";
import { cache } from "react";
import { db } from "@/core/db";
import { FORMATS_FICHIER, SEUILS_DEFAUT, seuilsValides, type FormatFichier, type ParametresFormation } from "./types";

/** Valeurs par défaut sûres si un paramètre est absent ou mal formé (points « À VALIDER »). */
export const DEFAUTS: ParametresFormation = {
  palierExpert: 9,
  seuils: SEUILS_DEFAUT,
  autoEvaluation: true,
  maxPropositions: 2,
  delaiValidationJours: 5,
  propositionMaintenue: true,
  coutsVisiblesManagers: true,
  controleContenuManager: false,
  retentionHistoriqueMois: 60,
  pjTailleMaxKo: 900,
  pjFormats: [...FORMATS_FICHIER],
  budgetDefaut: 100000,
  budgetSeuilAlerte: 80,
  budgetDerogation: true,
  sessionCompleteAttente: false,
  budgetReportSolde: true,
  budgetServicesLecture: ["COMPTA"],
  rappelDebutJours: 3,
  seuilEffectifMin: 5,
  seuilDependance: 2,
  seuilVigilance: 3,
};

const entier = (v: unknown, defaut: number, min: number, max: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : defaut;
};
const booleen = (v: unknown, defaut: boolean) => (typeof v === "boolean" ? v : defaut);

/** Paramètres du module (table `formation_parametres`), relus une fois par requête. */
export const lireParametresFormation = cache(async (): Promise<ParametresFormation> => {
  const { rows } = await db().query<{ cle: string; valeur: unknown }>("select cle, valeur from public.formation_parametres");
  const p = Object.fromEntries(rows.map((r) => [r.cle, r.valeur]));
  const d = DEFAUTS;
  const formats = Array.isArray(p.pj_formats) ? (p.pj_formats as unknown[]).filter((x): x is FormatFichier => (FORMATS_FICHIER as readonly unknown[]).includes(x)) : [];
  const palierExpert = entier(p.palier_expert, d.palierExpert, 1, 10);
  const seuils = { confirme: entier(p.palier_confirme, 4, 2, 9), senior: entier(p.palier_senior, 6, 3, 9), expert: palierExpert };
  return {
    palierExpert,
    seuils: seuilsValides(seuils) ? seuils : { ...SEUILS_DEFAUT, expert: Math.max(palierExpert, SEUILS_DEFAUT.senior + 1) },
    autoEvaluation: booleen(p.auto_evaluation_active, d.autoEvaluation),
    maxPropositions: entier(p.max_propositions_simultanees, d.maxPropositions, 1, 20),
    delaiValidationJours: entier(p.delai_validation_jours, d.delaiValidationJours, 1, 60),
    propositionMaintenue: booleen(p.proposition_maintenue_si_niveau_baisse, d.propositionMaintenue),
    coutsVisiblesManagers: booleen(p.couts_visibles_managers, d.coutsVisiblesManagers),
    controleContenuManager: booleen(p.controle_contenu_manager, d.controleContenuManager),
    retentionHistoriqueMois: entier(p.retention_historique_mois, d.retentionHistoriqueMois, 1, 600),
    // Plafond technique : 950 Ko (limite d'envoi des actions serveur, 1 Mo).
    pjTailleMaxKo: entier(p.pj_taille_max_ko, d.pjTailleMaxKo, 50, 950),
    pjFormats: formats.length ? formats : d.pjFormats,
    budgetDefaut: entier(p.budget_defaut, d.budgetDefaut, 0, 100000000),
    budgetSeuilAlerte: entier(p.budget_seuil_alerte, d.budgetSeuilAlerte, 1, 100),
    budgetDerogation: booleen(p.budget_derogation_obligatoire, d.budgetDerogation),
    sessionCompleteAttente: booleen(p.session_complete_liste_attente, d.sessionCompleteAttente),
    budgetReportSolde: booleen(p.budget_report_solde, d.budgetReportSolde),
    budgetServicesLecture: Array.isArray(p.budget_services_lecture)
      ? (p.budget_services_lecture as unknown[]).filter((x): x is string => typeof x === "string")
      : d.budgetServicesLecture,
    rappelDebutJours: entier(p.rappel_debut_jours, d.rappelDebutJours, 0, 60),
    seuilEffectifMin: entier(p.seuil_effectif_min, d.seuilEffectifMin, 1, 100),
    seuilDependance: entier(p.seuil_dependance, d.seuilDependance, 1, 20),
    seuilVigilance: entier(p.seuil_vigilance, d.seuilVigilance, 1, 50),
  };
});
