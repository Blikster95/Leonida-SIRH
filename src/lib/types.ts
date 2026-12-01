export type CollaborateurResume = {
  id_collaborateur: number;
  nom: string;
  prenom: string;
  email: string;
  type_contrat: string;
  code_service: string;
  intitule_poste: string;
};

/** Le salaire est volontairement absent : il est lu à la demande. */
export type Dossier = CollaborateurResume & {
  date_naissance: string;
  date_embauche: string;
  date_fin_contrat: string | null;
  niveau_classification: string;
  taux_temps_travail: number;
  solde_cp: number;
  solde_rtt: number;
  id_manager: number | null;
  manager_nom: string | null;
  manager_prenom: string | null;
  manager_poste: string | null;
  profil_acces: string;
  niveau_formation: string | null;
  competences_cles: string[];
};
