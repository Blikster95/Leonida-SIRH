import "server-only";
import { verifierAccesIndicateursRh } from "@/core/auth/indicateurs";
import { lireAcces } from "./droits";
import { lienFormation } from "./liens";
import { lireEnveloppes, lireIndicateurs } from "./suivi";

export type IndicateursFormation = {
  /** Année civile des chiffres : celle des enveloppes budgétaires. */
  annee: number;
  /** Enveloppes de toutes les équipes, report compris, et montants imputés (planifié, en cours, réalisé), en euros. */
  budget: { disponible: number; consomme: number };
  aVenir: number;
  enCours: number;
  terminees: number;
  /** Part des formations terminées parmi les formations planifiées, en cours et terminées ; null s'il n'y en a aucune. */
  tauxRealisation: number | null;
  /** Heures des formations terminées. */
  heures: number;
  /** Écran du module ouvert à ce compte. */
  lien: string;
};

/** Chiffres de toute l'entreprise pour le tableau de bord de la Vue globale : mêmes calculs que « Budget » et « Suivi », aucun nom. */
export async function lireIndicateursFormation(annee: number): Promise<IndicateursFormation> {
  await verifierAccesIndicateursRh();
  const [acces, enveloppes, indicateurs] = await Promise.all([lireAcces(), lireEnveloppes(annee), lireIndicateurs(annee, null)]);
  const n = (statut: string) => indicateurs.realisations.find((r) => r.statut === statut)?.n ?? 0;
  const [aVenir, enCours, terminees] = [n("PLANIFIE"), n("EN_COURS"), n("TERMINE")];
  return {
    annee,
    budget: { disponible: enveloppes.reduce((s, e) => s + e.disponible, 0), consomme: enveloppes.reduce((s, e) => s + e.consomme, 0) },
    aVenir,
    enCours,
    terminees,
    tauxRealisation: aVenir + enCours + terminees > 0 ? indicateurs.tauxRealisation : null,
    heures: indicateurs.heures,
    lien: acces.gestion ? lienFormation({ onglet: "suivi", vue: "pilotage", annee }) : acces.budget || acces.manager ? lienFormation({ onglet: "budget", annee }) : lienFormation(),
  };
}
