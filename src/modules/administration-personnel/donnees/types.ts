export type CollaborateurResume = {
  id_collaborateur: number;
  nom: string;
  prenom: string;
  email: string;
  type_contrat: string;
  code_service: string;
  intitule_poste: string;
  date_embauche: string;
  /** Date de sortie. */
  date_fin_contrat: string | null;
};

/** Le salaire est volontairement absent : il est lu à la demande. */
export type Dossier = CollaborateurResume & {
  date_naissance: string;
  niveau_classification: string;
  taux_temps_travail: number;
  solde_cp: number;
  solde_rtt: number;
  id_manager: number | null;
  manager_nom: string | null;
  manager_prenom: string | null;
  /** Vrai si la personne connectée a le droit d'ouvrir le dossier du manager. */
  manager_accessible: boolean;
  profil_acces: string;
  niveau_formation: string | null;
  competences_cles: string[];
};
