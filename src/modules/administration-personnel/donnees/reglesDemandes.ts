/** Demandes de documents du service RH au salarié : règles partagées serveur / navigateur. */

export const STATUTS_DEMANDE = {
  EN_ATTENTE: "En attente",
  DEPOSE: "Déposé",
  VALIDE: "Validé",
  REFUSE: "Refusé",
} as const;
export type StatutDemande = keyof typeof STATUTS_DEMANDE;

/** Badges de statut ; « En attente » et « Déposé » (action attendue) en orange, comme les pastilles d'alerte. */
export const BADGES_DEMANDE: Record<StatutDemande, string> = {
  EN_ATTENTE: "bg-orange-400/15 text-orange-400",
  DEPOSE: "bg-orange-400/15 text-orange-400",
  VALIDE: "bg-emerald-500/15 text-emerald-500",
  REFUSE: "bg-erreur/15 text-erreur",
};

export const LONGUEUR_INSTRUCTIONS = 1000;
export const LONGUEUR_REPONSE = 1000;

/** Filtres du suivi RH : à vérifier (déposées), en attente du salarié, terminées (validées et refusées). */
export const FILTRES_DEMANDES = [
  { cle: "deposees", libelle: "À vérifier", statuts: ["DEPOSE"] },
  { cle: "attente", libelle: "En attente du salarié", statuts: ["EN_ATTENTE"] },
  { cle: "terminees", libelle: "Terminées", statuts: ["VALIDE", "REFUSE"] },
] as const satisfies readonly { cle: string; libelle: string; statuts: readonly StatutDemande[] }[];
export type FiltreDemandes = (typeof FILTRES_DEMANDES)[number]["cle"];

export type DemandeDocument = {
  id: number;
  salarie_id: number;
  demandeur_id: number | null;
  demandeur: string | null;
  type_document_code: string;
  libelle_autre: string | null;
  instructions: string | null;
  reponse_salarie: string | null;
  /** Fichier joint par le salarié (document administratif lié) ; null pour une réponse écrite seule. */
  id_document: number | null;
  fichier_nom: string | null;
  fichier_taille: number | null;
  type_mime: string | null;
  morceaux: number;
  statut: StatutDemande;
  motif_refus: string | null;
  /** Horodatages ISO (UTC), affichés à l'heure de Paris. */
  created_at: string;
  date_depot: string | null;
  date_traitement: string | null;
};

/** Ligne du suivi RH : la demande et son salarié. */
export type LigneDemande = DemandeDocument & { nom: string; prenom: string; code_service: string };

export type SuiviDemandes = {
  disponible: boolean;
  lignes: LigneDemande[];
  total: number;
  page: number;
  compteurs: Record<FiltreDemandes, number>;
};

/** Fichier lié à une demande, au format attendu par l'aperçu et le téléchargement. */
export const fichierDemande = (d: DemandeDocument) =>
  d.id_document && d.fichier_nom && d.type_mime
    ? { id: d.id_document, nom_fichier: d.fichier_nom, type_mime: d.type_mime, morceaux: d.morceaux }
    : null;

/** Le salarié peut répondre tant que la demande attend sa réponse ou a été refusée. */
export const demandeOuverte = (d: Pick<DemandeDocument, "statut">) => d.statut === "EN_ATTENTE" || d.statut === "REFUSE";

export type ResultatDemande = { ok: true; message?: string } | { ok: false; erreur: string; champ?: string };
