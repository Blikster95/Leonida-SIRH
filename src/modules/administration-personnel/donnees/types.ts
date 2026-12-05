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
  /** Date d'ancienneté qui fait foi : manuelle (contrats) si renseignée, sinon date d'embauche. */
  date_anciennete: string;
  lieu_travail: string | null;
  statut_cadre: "CADRE" | "NON_CADRE" | null;
  niveau_classification: string;
  taux_temps_travail: number;
  solde_cp: number;
  solde_rtt: number;
  /** Code du cycle de travail (référence : public.gta_cycles_travail). */
  cycle_travail: string;
  cycle_libelle: string | null;
  cycle_rtt_annuels: number | null;
  id_manager: number | null;
  manager_nom: string | null;
  manager_prenom: string | null;
  /** Vrai si la personne connectée a le droit d'ouvrir le dossier du manager. */
  manager_accessible: boolean;
  profil_acces: string;
  niveau_formation: string | null;
  competences_cles: string[];
};
