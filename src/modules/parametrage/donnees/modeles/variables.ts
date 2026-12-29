/** Modèles Word de contrats, d'avenants et de certificats de travail : types et variables disponibles, partagés serveur / navigateur. */

export const TYPES_MODELES = {
  contrat_cdi: { libelle: "Contrat de travail — CDI", fichier: "Modele_Contrat_CDI.docx" },
  contrat_cdd: { libelle: "Contrat de travail — CDD", fichier: "Modele_Contrat_CDD.docx" },
  avenant_temps_travail: { libelle: "Avenant — Changement de temps de travail", fichier: "Modele_Avenant_Temps_de_travail.docx" },
  certificat_travail: { libelle: "Certificat de travail", fichier: "Modele_Certificat_de_travail.docx" },
} as const;
export type TypeModele = keyof typeof TYPES_MODELES;
export const estTypeModele = (v: unknown): v is TypeModele => typeof v === "string" && Object.hasOwn(TYPES_MODELES, v);

/** Au-delà, l'hébergement refuserait l'envoi. */
export const TAILLE_MAX_MODELE = 3 * 1024 * 1024;

type Variable = { nom: string; description: string; exemple: string; /** Modèles qui l'acceptent ; absent : tous. */ types?: readonly TypeModele[]; /** Vide admise : jamais signalée « à compléter ». */ facultative?: true };
const CDD = ["contrat_cdd"] as const;
const CONTRATS = ["contrat_cdi", "contrat_cdd"] as const;
const AVENANT = ["avenant_temps_travail"] as const;
const CONTRACTUELS = ["contrat_cdi", "contrat_cdd", "avenant_temps_travail"] as const;
const CERTIFICAT = ["certificat_travail"] as const;

export const GROUPES_VARIABLES = [
  {
    titre: "Entreprise",
    source: "Paramétrage > Entreprise",
    variables: [
      { nom: "entreprise_raison_sociale", description: "Raison sociale", exemple: "Société Exemple" },
      { nom: "entreprise_forme_juridique", description: "Forme juridique", exemple: "SAS" },
      { nom: "entreprise_siren", description: "SIREN", exemple: "123 456 789" },
      { nom: "entreprise_siret", description: "SIRET", exemple: "123 456 789 00012" },
      { nom: "entreprise_secteur_activite", description: "Secteur d'activité", exemple: "Industrie agroalimentaire" },
      { nom: "entreprise_code_naf", description: "Code NAF", exemple: "1089Z" },
      { nom: "entreprise_convention_collective", description: "Convention collective", exemple: "IDCC 1513" },
      { nom: "entreprise_typologie_pme", description: "Typologie PME", exemple: "PME (30 à 250 salariés)" },
      { nom: "entreprise_adresse", description: "Adresse du siège", exemple: "1 rue de l'Exemple" },
      { nom: "entreprise_code_postal", description: "Code postal du siège", exemple: "69000" },
      { nom: "entreprise_ville", description: "Ville du siège", exemple: "Lyon" },
    ],
  },
  {
    titre: "Signataire",
    source: "Compte connecté qui génère le document ; certificat automatique : RH référent du salarié",
    variables: [
      { nom: "signataire_nom_prenom", description: "Prénom et nom", exemple: "Camille Exemple" },
      { nom: "signataire_nom", description: "Nom", exemple: "Exemple" },
      { nom: "signataire_prenom", description: "Prénom", exemple: "Camille" },
      { nom: "signataire_fonction", description: "Poste occupé", exemple: "Responsable RH" },
    ],
  },
  {
    titre: "Salarié",
    source: "Fiche et dossier personnel",
    variables: [
      { nom: "salarie_civilite", description: "Civilité", exemple: "Mme", facultative: true },
      { nom: "salarie_nom", description: "Nom", exemple: "Modèle" },
      { nom: "salarie_prenom", description: "Prénom", exemple: "Dominique" },
      { nom: "salarie_matricule", description: "Matricule", exemple: "1000" },
      { nom: "salarie_date_naissance", description: "Date de naissance", exemple: "15/04/1990" },
      { nom: "salarie_ville_naissance", description: "Ville de naissance", exemple: "Grenoble" },
      { nom: "salarie_adresse", description: "Adresse", exemple: "12 avenue du Modèle" },
      { nom: "salarie_code_postal", description: "Code postal", exemple: "69003" },
      { nom: "salarie_ville", description: "Ville", exemple: "Lyon" },
    ],
  },
  {
    titre: "Contrat",
    source: "Période de contrat ouverte par l'embauche ou l'avenant",
    variables: [
      { nom: "contrat_type", description: "Type de contrat", exemple: "CDI", types: CONTRACTUELS },
      { nom: "contrat_date_debut", description: "Date de début du contrat", exemple: "01/02/2027", types: CONTRACTUELS },
      { nom: "contrat_date_fin", description: "Date de fin du contrat", exemple: "31/07/2027", types: CDD },
      { nom: "contrat_motif_cdd", description: "Motif du recours au CDD, saisi à la génération", exemple: "accroissement temporaire de l'activité lié au lancement d'une gamme", types: CDD },
      { nom: "contrat_poste", description: "Poste", exemple: "Assistant logistique", types: CONTRACTUELS },
      { nom: "contrat_service", description: "Service", exemple: "Logistique", types: CONTRACTUELS },
      { nom: "contrat_categorie", description: "Catégorie professionnelle", exemple: "Employé", types: CONTRACTUELS },
      { nom: "contrat_statut", description: "Statut (Cadre ou Non-cadre)", exemple: "Non-cadre", types: CONTRACTUELS },
      { nom: "contrat_lieu_travail", description: "Lieu de travail", exemple: "Lyon", types: CONTRACTUELS },
      { nom: "contrat_manager", description: "Responsable hiérarchique", exemple: "Alex Encadrant", types: CONTRACTUELS },
      { nom: "contrat_temps_travail", description: "Durée du travail, en toutes lettres", exemple: "35 heures par semaine, à temps plein", types: CONTRACTUELS },
      { nom: "contrat_taux_activite", description: "Taux d'activité", exemple: "100 %", types: CONTRACTUELS },
      { nom: "contrat_salaire_brut_mensuel", description: "Salaire brut mensuel", exemple: "2 300,00 €", types: CONTRACTUELS },
      { nom: "contrat_salaire_brut_annuel", description: "Salaire brut mensuel × 12", exemple: "27 600,00 €", types: CONTRACTUELS },
      { nom: "contrat_periode_essai", description: "Phrase complète : durée de l'essai, ou absence d'essai", exemple: "Le contrat comporte une période d'essai qui se termine le 01/04/2027 inclus.", types: CONTRATS },
      { nom: "contrat_fin_essai", description: "Date de fin de la période d'essai", exemple: "01/04/2027", types: CONTRATS },
    ],
  },
  {
    titre: "Avenant",
    source: "Avenant « Changement de cycle horaire »",
    variables: [
      { nom: "avenant_date_effet", description: "Date d'effet", exemple: "01/03/2027", types: AVENANT },
      { nom: "avenant_ancien_temps_travail", description: "Durée du travail avant l'avenant", exemple: "35 heures par semaine, à temps plein", types: AVENANT },
      { nom: "avenant_nouveau_temps_travail", description: "Durée du travail après l'avenant", exemple: "39 heures par semaine, à temps plein", types: AVENANT },
    ],
  },
  {
    titre: "Certificat de travail",
    source: "Contrats enchaînés sans coupure jusqu'à la sortie, et protection sociale à cette date",
    variables: [
      { nom: "certificat_date_debut", description: "Premier jour de la présence continue", exemple: "01/02/2025", types: CERTIFICAT },
      { nom: "certificat_date_fin", description: "Date de sortie : dernier jour du contrat", exemple: "31/01/2027", types: CERTIFICAT },
      { nom: "periode_dates", description: "Dates d'une période ; la ligne du tableau se répète pour chaque période", exemple: "Du 01/02/2025 au 31/01/2027", types: CERTIFICAT },
      { nom: "periode_emploi", description: "Poste occupé pendant la période, dans la même ligne du tableau", exemple: "Assistant logistique", types: CERTIFICAT },
      { nom: "si_portabilite", description: "Seule sur sa ligne : début du passage retiré en cas de démission, de retraite ou de décès, ou sans mutuelle ni prévoyance", exemple: "", types: CERTIFICAT, facultative: true },
      { nom: "certificat_garanties", description: "Garanties du salarié à sa sortie : santé, prévoyance ou les deux", exemple: "santé et prévoyance", types: CERTIFICAT, facultative: true },
      { nom: "fin_portabilite", description: "Seule sur sa ligne : fin de ce passage", exemple: "", types: CERTIFICAT, facultative: true },
    ],
  },
  {
    titre: "Document",
    source: "Calculé à la génération",
    variables: [{ nom: "date_document", description: "Date du jour", exemple: "15/01/2027" }],
  },
] as const satisfies readonly { titre: string; source: string; variables: readonly Variable[] }[];

export type NomVariable = (typeof GROUPES_VARIABLES)[number]["variables"][number]["nom"];
export type ValeursDocument = Partial<Record<NomVariable, string>>;
/** Parties variables d'un certificat de travail : lignes du tableau des emplois, passage sur la portabilité gardé ou retiré. */
export type PartiesVariables = { periodes: { dates: string; emploi: string }[]; portabilite: boolean };
export const PARTIES_EXEMPLE: PartiesVariables = {
  periodes: [{ dates: "Du 01/02/2025 au 31/07/2025", emploi: "Employé logistique" }, { dates: "Du 01/08/2025 au 31/01/2027", emploi: "Assistant logistique" }],
  portabilite: true,
};

/** Groupes et variables acceptés par un modèle. */
export const variablesDe = (type: TypeModele): { titre: string; source: string; variables: Variable[] }[] =>
  GROUPES_VARIABLES.map((g) => ({ ...g, variables: (g.variables as readonly Variable[]).filter((v) => !v.types || v.types.includes(type)) })).filter((g) => g.variables.length > 0);

/** Contrôle du fichier choisi, identique dans le navigateur et côté serveur. */
export function erreurFichierModele(f: { name: string; size: number }): string | null {
  if (!/\.docx$/i.test(f.name)) return "Choisissez un document Word au format .docx (ni .doc, ni .docm, ni PDF).";
  if (f.size <= 0) return "Le fichier est vide.";
  if (f.size > TAILLE_MAX_MODELE) return "Le fichier dépasse 3 Mo : réduisez ses images dans Word (« Compresser les images »).";
  return null;
}
