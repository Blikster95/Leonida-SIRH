/** Synthèse des documents d'un salarié : un statut par type de document (Mon dossier > Mes documents > Synthèse). */
import { libelleCategorie, type DocumentAdministratif } from "./reglesDocuments";
import type { DemandeDocument } from "./reglesDemandes";
import type { TypeDocument } from "./reglesReferentiels";

export const STATUTS_SYNTHESE = {
  REFUSE: "Refusé",
  EXPIRE: "Expiré",
  EN_ATTENTE: "En attente",
  A_FOURNIR: "À fournir",
  A_JOUR: "À jour",
  NON_DEPOSE: "Non déposé",
} as const;
export type StatutSynthese = keyof typeof STATUTS_SYNTHESE;

export type LigneSynthese = {
  cle: string;
  libelle: string;
  obligatoire: boolean;
  statut: StatutSynthese;
  /** Horodatage ISO du dernier mouvement ; null si rien n'a été déposé ni demandé. */
  date: string | null;
  detail: string;
  /** Sous-onglet où agir ou consulter. */
  vue: "demandes" | "depots";
};

/** `date_expiration` (AAAA-MM-JJ) n'est pas encore enregistrée : renseignée un jour, elle fera passer le document en « Expiré ». */
type DocumentDate = DocumentAdministratif & { date_expiration?: string | null };
type Mouvement = Omit<LigneSynthese, "cle" | "libelle" | "obligatoire">;

const dernier = (...dates: (string | null)[]) => dates.reduce((a, b) => (b && (!a || b > a) ? b : a), null);

function mouvementDocument(d: DocumentDate, aujourdhui: string): Mouvement {
  const base = { vue: "depots" as const, date: dernier(d.date_depot, d.date_validation, d.date_refus) };
  if (d.statut === "REFUSE") return { ...base, statut: "REFUSE", detail: "Document refusé : déposez-en un nouveau" };
  if (d.statut !== "VALIDE") return { ...base, statut: "EN_ATTENTE", detail: "En cours de vérification par le service RH" };
  if (d.date_expiration && d.date_expiration < aujourdhui) {
    return { ...base, statut: "EXPIRE", detail: `Expiré depuis le ${d.date_expiration.split("-").reverse().join("/")} : déposez un document à jour` };
  }
  return { ...base, statut: "A_JOUR", detail: "Document validé" };
}

function mouvementDemande(d: DemandeDocument): Mouvement {
  const base = { vue: "demandes" as const, date: dernier(d.created_at, d.date_depot, d.date_traitement) };
  if (d.statut === "EN_ATTENTE") return { ...base, statut: "EN_ATTENTE", detail: "Demandé par le service RH : votre réponse est attendue" };
  if (d.statut === "DEPOSE") return { ...base, statut: "EN_ATTENTE", detail: "Réponse en cours de vérification par le service RH" };
  if (d.statut === "REFUSE") return { ...base, statut: "REFUSE", detail: "Réponse refusée : vous pouvez répondre à nouveau" };
  return { ...base, statut: "A_JOUR", detail: "Réponse validée" };
}

/**
 * Une ligne par type actif du Paramétrage (hors « Autre »), plus les types désactivés et les documents « Autre » réellement
 * déposés ou demandés. Le mouvement le plus récent (dépôt, décision ou demande du RH) donne le statut. Ce qui demande une action est en tête.
 */
export function synthetiserDocuments(types: readonly TypeDocument[], documents: readonly DocumentDate[], demandes: readonly DemandeDocument[], aujourdhui: string): LigneSynthese[] {
  const lignes = new Map<string, LigneSynthese>();
  const cleDe = (code: string, libelleAutre: string | null) => (code === "AUTRE" ? `AUTRE:${(libelleAutre ?? "").trim().toLowerCase()}` : code);
  for (const t of types) {
    if (!t.actif || t.code === "AUTRE") continue;
    lignes.set(t.code, {
      cle: t.code,
      libelle: t.libelle,
      obligatoire: t.obligatoire,
      statut: t.obligatoire ? "A_FOURNIR" : "NON_DEPOSE",
      date: null,
      detail: t.obligatoire ? "Pièce obligatoire, encore jamais déposée" : "Pièce facultative",
      vue: "depots",
    });
  }
  const ajouter = (code: string, libelleAutre: string | null, m: Mouvement) => {
    const cle = cleDe(code, libelleAutre);
    const actuelle = lignes.get(cle);
    // À date égale, la demande (traitée après les documents) l'emporte : un fichier joint et sa demande suivent la même décision.
    if (actuelle?.date && m.date && m.date < actuelle.date) return;
    lignes.set(cle, {
      cle,
      libelle: actuelle?.libelle ?? libelleCategorie({ categorie: code, libelle_autre: libelleAutre }, types),
      obligatoire: actuelle?.obligatoire ?? false,
      ...m,
    });
  };
  for (const d of documents) ajouter(d.categorie, d.libelle_autre, mouvementDocument(d, aujourdhui));
  for (const d of demandes) ajouter(d.type_document_code, d.libelle_autre, mouvementDemande(d));
  const ordre = Object.keys(STATUTS_SYNTHESE);
  return [...lignes.values()].sort((a, b) => ordre.indexOf(a.statut) - ordre.indexOf(b.statut) || a.libelle.localeCompare(b.libelle, "fr"));
}
