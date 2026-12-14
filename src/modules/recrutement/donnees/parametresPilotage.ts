import "server-only";
import { cache } from "react";
import { db } from "@/core/db";
import { FORMATS_PIECE_JOINTE, type FormatPieceJointe, type ParametresPilotage } from "./typesPilotage";

/** Valeurs par défaut sûres du Lot 2 (points « À VALIDER », voir PARAMETRAGE.md). */
export const PARAMETRES_PILOTAGE_DEFAUT: ParametresPilotage = {
  circuitValidation: "RH",
  accesManagerCandidatures: "LIMITE",
  avisManagerEntretien: false,
  seuilDemandeJours: 5,
  seuilProcessusJours: 10,
  retentionCandidaturesMois: 24,
  informationCandidat:
    "Les données de la personne candidate sont utilisées pour ce recrutement et conservées 24 mois après le dernier contact. Elle peut exercer ses droits auprès du service RH.",
  pjTailleMaxKo: 900,
  pjMaxParObjet: 10,
  pjFormats: [...FORMATS_PIECE_JOINTE],
  motifsRefus: [
    "Profil ne correspondant pas au poste",
    "Expérience insuffisante",
    "Compétences techniques insuffisantes",
    "Prétentions salariales",
    "Candidat retenu sur un autre profil",
    "Désistement du candidat",
    "Poste pourvu ou annulé",
    "Autre",
  ],
};

const entier = (v: unknown, d: number, max = 3650) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n <= max ? n : d;
};

/** Paramètres du Lot 2, relus une fois par requête et validés avant usage. */
export const lireParametresPilotage = cache(async (): Promise<ParametresPilotage> => {
  const { rows } = await db().query<{ cle: string; valeur: unknown }>(
    `select cle, valeur from public.recrutement_parametres
      where cle in ('circuit_validation', 'acces_manager_candidatures', 'avis_manager_entretien', 'seuil_demande_jours',
                    'seuil_processus_jours', 'retention_candidatures_mois', 'information_candidat',
                    'motifs_refus_candidature', 'pj_taille_max_ko', 'pj_max_par_objet', 'pj_formats')`,
  );
  const p = Object.fromEntries(rows.map((r) => [r.cle, r.valeur]));
  const d = PARAMETRES_PILOTAGE_DEFAUT;
  const motifs = Array.isArray(p.motifs_refus_candidature)
    ? (p.motifs_refus_candidature as unknown[]).filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim())
    : [];
  const formats = Array.isArray(p.pj_formats)
    ? (p.pj_formats as unknown[]).filter((x): x is FormatPieceJointe => (FORMATS_PIECE_JOINTE as readonly unknown[]).includes(x))
    : [];
  return {
    circuitValidation: p.circuit_validation === "RESPONSABLE_RH" ? "RESPONSABLE_RH" : "RH",
    accesManagerCandidatures: p.acces_manager_candidatures === "AUCUN" ? "AUCUN" : "LIMITE",
    avisManagerEntretien: p.avis_manager_entretien === true,
    seuilDemandeJours: entier(p.seuil_demande_jours, d.seuilDemandeJours),
    seuilProcessusJours: entier(p.seuil_processus_jours, d.seuilProcessusJours),
    retentionCandidaturesMois: entier(p.retention_candidatures_mois, d.retentionCandidaturesMois, 120),
    informationCandidat: typeof p.information_candidat === "string" && p.information_candidat.trim() ? p.information_candidat.trim() : d.informationCandidat,
    // Plafond technique : 950 Ko (limite d'envoi des Server Actions, 1 Mo).
    pjTailleMaxKo: entier(p.pj_taille_max_ko, d.pjTailleMaxKo, 950),
    pjMaxParObjet: entier(p.pj_max_par_objet, d.pjMaxParObjet, 50),
    pjFormats: formats.length ? formats : d.pjFormats,
    motifsRefus: motifs.length ? motifs : d.motifsRefus,
  };
});
