/** Documents administratifs du salarié : règles partagées serveur / navigateur. */

import { MES_DOCUMENTS } from "./chemins";
import { libelleDe, type Choix } from "./reglesReferentiels";

/**
 * Types de pièces d'avant la migration 0035 : les types sont désormais gérés dans Paramétrage > Types de documents
 * (lus par `lireReferentiels`) ; cette liste ne sert plus que de repli. « AUTRE » garde son libellé libre.
 */
export const CATEGORIES_DOCUMENT = {
  IDENTITE: "Pièce d'identité",
  RIB: "RIB",
  SECURITE_SOCIALE: "Attestation de Sécurité sociale",
  DOMICILE: "Justificatif de domicile",
  TRANSPORT: "Justificatif de transport",
  AUTRE: "Autre justificatif",
} as const;
/** Code d'un type de document du Paramétrage. */
export type CategorieDocument = string;

export const STATUTS_DOCUMENT = {
  EN_ATTENTE: "En attente de vérification",
  VALIDE: "Validé",
  REFUSE: "Refusé",
} as const;
export type StatutDocument = keyof typeof STATUTS_DOCUMENT;

/** 10 Mo par pièce jointe ; envoi par morceaux de 512 Kio (limite des Server Actions). */
export const TAILLE_MAX_DOCUMENT = 10 * 1024 * 1024;
export const TAILLE_MORCEAU_DOCUMENT = 512 * 1024;
export const LONGUEUR_LIBELLE = 120;
export const LONGUEUR_MESSAGE = 1000;

/** Formats autorisés : extension et type MIME, vérifiés aussi sur la signature du fichier côté serveur. */
export const FORMATS_DOCUMENT: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};
export const ACCEPT_DOCUMENT = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";

/** Type MIME déduit de l'extension (PDF, JPG, PNG), ou null si le format n'est pas autorisé. */
export const typeDocument = (nom: string): string | null => FORMATS_DOCUMENT[nom.split(".").pop()?.toLowerCase() ?? ""] ?? null;

export const formaterTailleDocument = (o: number) =>
  o < 1024 * 1024 ? `${Math.max(1, Math.round(o / 1024))} Ko` : `${(o / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;

/** Contrôle du fichier choisi, identique dans le formulaire et côté serveur. */
export function erreurFichier(f: { name: string; size: number }): string | null {
  if (!typeDocument(f.name)) return `Format non autorisé (« ${f.name} ») : seuls les fichiers PDF, JPG et PNG sont acceptés.`;
  if (f.size <= 0) return "Le fichier est vide.";
  if (f.size > TAILLE_MAX_DOCUMENT) {
    return `Le fichier pèse ${formaterTailleDocument(f.size)} : la taille maximale autorisée est de 10 Mo par pièce jointe.`;
  }
  return null;
}

export type DocumentAdministratif = {
  id: number;
  categorie: CategorieDocument;
  libelle_autre: string | null;
  nom_fichier: string;
  type_mime: string;
  taille_octets: number;
  message_salarie: string | null;
  statut: StatutDocument;
  motif_refus: string | null;
  /** Horodatages ISO (UTC) ; affichés à l'heure de Paris. */
  date_depot: string;
  date_validation: string | null;
  date_refus: string | null;
  /** « AAAA-MM-JJ », renseignée par le service RH (migration 0065) ; null sinon. */
  date_expiration: string | null;
  /** Déposé par le service RH (directement validé). */
  depose_par_rh: boolean;
  morceaux: number;
};

/** Ligne de la file « Documents salariés » : le document et son salarié. */
export type LigneFileDocuments = DocumentAdministratif & { matricule: number; nom: string; prenom: string; code_service: string };

/** Onglets de la file : à traiter (« En attente ») ou traités (« Terminé » : validés et refusés). */
export type OngletFile = "EN_ATTENTE" | "TERMINE";

/** Chemin du sous-onglet « Suivi document » de la brique Communication (file de validation RH). */
export const FILE_DOCUMENTS = "/communication/documents";

/** Lien de notification d'un dépôt spontané (et clé d'acquittement : son ouverture le marque lu). */
export const lienDocumentRh = (id: number) => `${FILE_DOCUMENTS}?document=${id}`;
/** Lien de notification d'une réponse à une demande de document (et clé d'acquittement). */
export const lienDemandeRh = (id: number) => `${FILE_DOCUMENTS}?demande=${id}`;
/** Côté salarié (Mon dossier > Mes documents) : lien et clé d'acquittement d'une demande reçue ou de son refus. */
export const lienDemandeSalarie = (id: number) => `${MES_DOCUMENTS}&demande=${id}`;
/** Côté salarié : lien et clé d'acquittement du refus d'un document déposé spontanément. */
export const lienDocumentSalarie = (id: number) => `${MES_DOCUMENTS}&document=${id}`;

const fmtDate = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Paris" });
/** « 13/12/2026 » (jour à Paris). */
export const formaterJour = (iso: string) => fmtDate.format(new Date(iso));

export type ResultatDocuments = { ok: true; documents: DocumentAdministratif[]; message?: string } | { ok: false; erreur: string };

/** Relance du salarié et date d'expiration (Suivi document). */
export type ResultatRelance = { ok: true; message: string } | { ok: false; erreur: string };

/** Libellé du type (référentiel du Paramétrage si fourni), complété de la précision pour « AUTRE ». */
export const libelleCategorie = (d: Pick<DocumentAdministratif, "categorie" | "libelle_autre">, types?: readonly Choix[]) => {
  const base = types ? libelleDe(types, d.categorie) : (CATEGORIES_DOCUMENT as Record<string, string>)[d.categorie] ?? d.categorie;
  return d.categorie === "AUTRE" && d.libelle_autre ? `${base} : ${d.libelle_autre}` : base;
};

const fmtHorodatage = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris",
});
/** « 13/12/2026 à 14:32 » (heure de Paris). */
export const formaterHorodatage = (iso: string) => fmtHorodatage.format(new Date(iso)).replace(" ", " à ");
