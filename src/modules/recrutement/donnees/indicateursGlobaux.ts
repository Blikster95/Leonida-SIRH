import "server-only";
import { verifierAccesIndicateursRh } from "@/core/auth/indicateurs";
import { lireAcces } from "./droits";
import { BASE, lienProduction } from "./liens";
import { lireChiffresPilotage, lireSourcesPilotage } from "./tableauBord";
import { LIBELLES_SOURCE, type FiltresTableau } from "./typesPilotage";

export type IndicateursRecrutement = {
  /** Postes à pourvoir aujourd'hui, quelle que soit la date de la demande. */
  postesOuverts: number;
  /** Candidatures reçues dans la période, et ce qu'elles sont devenues. */
  candidatures: number;
  finalises: number;
  delaiMoyenJours: number | null;
  /** Sources des candidatures de la période, de la plus fréquente à la moins fréquente. */
  sources: { libelle: string; nombre: number }[];
  /** Écran du module ouvert à ce compte. */
  lien: string;
};

/** Chiffres de toute l'entreprise pour le tableau de bord de la Vue globale : mêmes définitions que « Indicateurs », aucun nom. */
export async function lireIndicateursRecrutement({ du, au }: { du: string; au: string }): Promise<IndicateursRecrutement> {
  await verifierAccesIndicateursRh();
  const tous: FiltresTableau = { du: null, au: null, service: null, charge: null, statut: null };
  const periode = { ...tous, du, au };
  const [acces, actuels, recus, sources] = await Promise.all([lireAcces(), lireChiffresPilotage(tous), lireChiffresPilotage(periode), lireSourcesPilotage(periode)]);
  return {
    postesOuverts: actuels.postes,
    candidatures: sources.reduce((n, s) => n + s.n, 0),
    finalises: sources.reduce((n, s) => n + s.finalises, 0),
    delaiMoyenJours: recus.delai,
    sources: sources.map((s) => ({ libelle: LIBELLES_SOURCE[s.source], nombre: s.n })).sort((a, b) => b.nombre - a.nombre || a.libelle.localeCompare(b.libelle, "fr")),
    lien: acces.production ? lienProduction({ onglet: "tableau", du, au }) : BASE,
  };
}
