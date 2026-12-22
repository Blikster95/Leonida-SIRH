import type { Origine } from "./types";

/** Champs contrôlés avant publication (RG-01, RG-02, § 2.3). */
export type ChampsPublication = {
  idTheme: number | null;
  dureeHeures: number | null;
  description: string;
  publicCible: string;
  origine: Origine;
  idOrganisme: number | null;
  formateur: string | null;
  certifiante: boolean;
  certifIntitule: string | null;
  certifOrganisme: string | null;
};

/**
 * CF-21 : champs manquants pour publier, par identifiant de champ du formulaire (erreur affichée sous chaque champ).
 * Fonction pure, partagée par l'action de publication et l'écran de gestion.
 */
export function erreursPublication(s: ChampsPublication): Record<string, string> {
  const e: Record<string, string> = {};
  if (!s.idTheme) e.theme = "Thème obligatoire pour publier.";
  if (!s.dureeHeures) e.duree = "Durée obligatoire pour publier.";
  if (!s.description?.trim()) e.description = "Description et objectifs obligatoires pour publier.";
  if (!s.publicCible?.trim()) e.publicCible = "Public cible obligatoire pour publier.";
  if (s.origine === "EXTERNE" && !s.idOrganisme) e.organisme = "Organisme obligatoire pour une formation externe.";
  if (s.origine === "INTERNE" && !s.idOrganisme && !s.formateur) e.formateur = "Formateur ou auteur obligatoire pour une formation interne.";
  if (s.certifiante && !s.certifIntitule) e.certifIntitule = "Intitulé de la certification obligatoire (RG-02).";
  if (s.certifiante && !s.certifOrganisme) e.certifOrganisme = "Organisme certificateur obligatoire (RG-02).";
  return e;
}
