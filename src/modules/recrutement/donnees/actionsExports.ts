"use server";

import { SERVICES } from "@/core/auth/identite";
import { lireDemandesRh, lireFiltresDemandes, lireProcessus } from "./demandes";
import { exigerProduction } from "./droits";
import { tracer } from "./historique";
import { lireFiltresTableau, lireIndicateursPilotage } from "./tableauBord";
import { LIBELLES_STATUT_CANDIDATURE, LIBELLES_STATUT_OFFRE } from "./types";
import { LIBELLES_PRIORITE, LIBELLES_SOURCE, LIBELLES_STATUT_DEMANDE } from "./typesPilotage";

/*
 * Exports Excel / CSV (L2-T03), réservés au profil recrutement et tracés (auteur, date, filtres, volume).
 * Les filtres reçus du navigateur sont revalidés ici.
 */

export type TableauExport = { ok: true; entetes: string[]; lignes: (string | number | null)[][] } | { ok: false; erreur: string };
type Params = Record<string, string | undefined>;

const libService = (code: string) => SERVICES[code]?.libelle ?? code;

export async function exporterDemandes(p: Params): Promise<TableauExport> {
  const a = await exigerProduction();
  const f = lireFiltresDemandes(p ?? {});
  const lignes = await lireDemandesRh(f, a);
  await tracer({ objet: "EXPORT", idObjet: null, action: "EXPORT", auteur: a.utilisateur.id, nouvelle: `Demandes : ${lignes.length} ligne(s)`, commentaire: JSON.stringify(f) });
  return {
    ok: true,
    entetes: ["Référence", "Poste", "Service", "Manager", "Demandeur", "Contrat", "Postes", "Priorité", "Statut", "Chargé", "Créée le", "Envoyée le", "Jours sans action", "En retard"],
    lignes: lignes.map((d) => [
      d.reference, d.intitule, libService(d.codeService), d.managerEquipe, d.demandeur, d.typeContrat, d.nbPostes, LIBELLES_PRIORITE[d.priorite],
      LIBELLES_STATUT_DEMANDE[d.statut], d.charge, d.creeLe.slice(0, 10), d.soumiseLe?.slice(0, 10) ?? null, d.joursSansAction, d.enRetard ? "Oui" : "Non",
    ]),
  };
}

export async function exporterProcessus(): Promise<TableauExport> {
  const a = await exigerProduction();
  const lignes = await lireProcessus({ idCharge: a.idPortefeuille });
  await tracer({ objet: "EXPORT", idObjet: null, action: "EXPORT", auteur: a.utilisateur.id, nouvelle: `Processus : ${lignes.length} ligne(s)` });
  return {
    ok: true,
    entetes: ["Poste", "Demande", "Offre", "Service", "Manager", "Chargé", "État de l'offre", "Étape", "Candidatures", "Priorité", "Ancienneté (jours sans action)", "Bloqué / en retard", "Prochaine action"],
    lignes: lignes.map((p) => [
      p.intitule, p.referenceDemande, p.referenceOffre, libService(p.codeService), p.manager, p.charge, p.statutOffre ? LIBELLES_STATUT_OFFRE[p.statutOffre] : "Offre à créer",
      p.etape, p.nbCandidatures, LIBELLES_PRIORITE[p.priorite], p.joursSansAction, p.enRetard ? "Oui" : "Non", p.prochaineAction,
    ]),
  };
}

export async function exporterIndicateurs(p: Params): Promise<TableauExport> {
  const a = await exigerProduction();
  const f = lireFiltresTableau(p ?? {}, a);
  const i = await lireIndicateursPilotage(f);
  await tracer({ objet: "EXPORT", idObjet: null, action: "EXPORT", auteur: a.utilisateur.id, nouvelle: "Indicateurs du tableau de bord", commentaire: JSON.stringify(f) });
  const l: (string | number | null)[][] = [
    ["Synthèse", "Demandes", i.demandes],
    ["Synthèse", "Demandes en attente de validation", i.demandesEnAttente],
    ["Synthèse", "Postes ouverts", i.postesOuverts],
    ["Synthèse", "Offres publiées", i.offresPubliees],
    ["Synthèse", "Candidatures reçues", i.candidatures],
    ["Synthèse", "Recrutements finalisés", i.finalises],
    ["Synthèse", "Recrutements abandonnés", i.abandonnes],
    ["Synthèse", "Délai moyen de recrutement (jours)", i.delaiMoyenJours],
    ["Cooptation (Lot 1)", "Cooptations reçues", i.cooptations],
    ["Cooptation (Lot 1)", "Recrutements issus de la cooptation", i.recrutementsCooptation],
    ...Object.entries(i.parSource).map(([s, n]) => ["Candidatures par source", LIBELLES_SOURCE[s as keyof typeof LIBELLES_SOURCE], n]),
    ...Object.entries(i.parEtape).map(([s, n]) => ["Candidatures par étape", LIBELLES_STATUT_CANDIDATURE[s as keyof typeof LIBELLES_STATUT_CANDIDATURE], n]),
    ...i.parService.flatMap((s) => [
      [`Service : ${libService(s.code)}`, "Offres", s.offres],
      [`Service : ${libService(s.code)}`, "Candidatures", s.candidatures],
      [`Service : ${libService(s.code)}`, "Recrutements finalisés", s.finalises],
    ]),
    ...i.parContrat.flatMap((c) => [
      [`Contrat : ${c.contrat}`, "Offres", c.offres],
      [`Contrat : ${c.contrat}`, "Candidatures", c.candidatures],
    ]),
  ];
  return { ok: true, entetes: ["Rubrique", "Indicateur", "Valeur"], lignes: l };
}
