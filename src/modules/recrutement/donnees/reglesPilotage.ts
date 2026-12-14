/*
 * Règles de saisie du Lot 2, partagées navigateur / serveur : contrôle en temps réel dans le formulaire,
 * rejoué tel quel par l'action serveur (le navigateur n'est jamais cru).
 */
import { TYPES_CONTRAT } from "./types";
import { MOTIFS_DEMANDE, NIVEAUX_EXPERIENCE, PRIORITES, type ChampDemande, type SaisieDemande } from "./typesPilotage";

export const MAX_INTITULE = 150;
export const MAX_LONG = 4000;
export const MAX_MOYEN = 2000;
export const MAX_COMPETENCES = 15;

/** Ordre des champs (focus sur le premier en erreur). */
export const CHAMPS_DEMANDE: ChampDemande[] = [
  "intitule",
  "idManagerEquipe",
  "codeService",
  "lieu",
  "typeContrat",
  "nbPostes",
  "motif",
  "motifPrecision",
  "datePrisePoste",
  "missions",
  "competences",
  "qualifications",
  "niveauExperience",
  "priorite",
  "justification",
  "informations",
];

const aujourdhui = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());

/**
 * Erreur d'un champ, ou `null`. `envoi` : contrôles complets de l'envoi aux RH ; sinon (brouillon) seuls
 * l'intitulé et les formats sont vérifiés.
 */
export function verifierChampDemande(c: ChampDemande, s: SaisieDemande, envoi: boolean): string | null {
  const requis = (v: string, msg: string) => (envoi && !v.trim() ? msg : null);
  switch (c) {
    case "intitule": {
      const v = s.intitule.trim();
      if (!v) return "Indiquez l’intitulé du poste.";
      if (v.length < 3) return "L’intitulé doit faire au moins 3 caractères.";
      return v.length > MAX_INTITULE ? `L’intitulé est limité à ${MAX_INTITULE} caractères.` : null;
    }
    case "idManagerEquipe":
      return requis(s.idManagerEquipe, "Choisissez l’équipe concernée.");
    case "codeService":
      return requis(s.codeService, "Choisissez d’abord l’équipe : le service en découle.");
    case "lieu":
      return requis(s.lieu, "Indiquez le lieu de travail.") ?? (s.lieu.length > 80 ? "Lieu limité à 80 caractères." : null);
    case "typeContrat":
      if (s.typeContrat && !(TYPES_CONTRAT as readonly string[]).includes(s.typeContrat)) return "Type de contrat invalide.";
      return requis(s.typeContrat, "Choisissez le type de contrat.");
    case "nbPostes": {
      if (!s.nbPostes.trim()) return requis("", "Indiquez le nombre de postes.");
      const n = Number(s.nbPostes);
      return Number.isInteger(n) && n >= 1 && n <= 50 ? null : "Le nombre de postes doit être un entier entre 1 et 50.";
    }
    case "motif":
      if (s.motif && !(MOTIFS_DEMANDE as readonly string[]).includes(s.motif)) return "Motif invalide.";
      return requis(s.motif, "Choisissez le motif de la demande.");
    case "motifPrecision":
      if (s.motifPrecision.length > 200) return "Précision limitée à 200 caractères.";
      return s.motif === "AUTRE" && envoi && !s.motifPrecision.trim() ? "Précisez le motif." : null;
    case "datePrisePoste":
      if (!s.datePrisePoste) return requis("", "Indiquez la date de prise de poste souhaitée.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s.datePrisePoste)) return "Date invalide.";
      return envoi && s.datePrisePoste < aujourdhui() ? "La date de prise de poste ne peut pas être passée." : null;
    case "missions":
      return requis(s.missions, "Décrivez les missions du poste.") ?? (s.missions.length > MAX_LONG ? `Missions limitées à ${MAX_LONG} caractères.` : null);
    case "competences":
      if (s.competences.length > MAX_COMPETENCES) return `${MAX_COMPETENCES} compétences au maximum.`;
      return envoi && s.competences.length === 0 ? "Choisissez au moins une compétence du référentiel." : null;
    case "qualifications":
      return s.qualifications.length > MAX_MOYEN ? `Qualifications limitées à ${MAX_MOYEN} caractères.` : null;
    case "niveauExperience":
      if (s.niveauExperience && !(NIVEAUX_EXPERIENCE as readonly string[]).includes(s.niveauExperience)) return "Niveau invalide.";
      return requis(s.niveauExperience, "Choisissez le niveau d’expérience.");
    case "priorite":
      if (s.priorite && !(PRIORITES as readonly string[]).includes(s.priorite)) return "Priorité invalide.";
      return requis(s.priorite, "Choisissez la priorité.");
    case "justification":
      return requis(s.justification, "Justifiez le besoin.") ?? (s.justification.length > MAX_MOYEN ? `Justification limitée à ${MAX_MOYEN} caractères.` : null);
    case "informations":
      return s.informations.length > MAX_MOYEN ? `Informations limitées à ${MAX_MOYEN} caractères.` : null;
  }
}

export function verifierDemande(s: SaisieDemande, envoi: boolean): Partial<Record<ChampDemande, string>> {
  const erreurs: Partial<Record<ChampDemande, string>> = {};
  for (const c of CHAMPS_DEMANDE) {
    const e = verifierChampDemande(c, s, envoi);
    if (e) erreurs[c] = e;
  }
  return erreurs;
}

/** E-mail simple (contrôle de forme, comme le Lot 1). */
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
