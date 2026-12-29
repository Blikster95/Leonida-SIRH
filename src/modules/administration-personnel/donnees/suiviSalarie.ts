/** Documents d'un salarié dans « Communication > Suivi document » : dépôts et demandes du service RH réunis, par statut. Règles pures. */
import type { DemandeDocument } from "./reglesDemandes";
import type { DocumentAdministratif } from "./reglesDocuments";
import { normaliser } from "./formats";

export const STATUTS_SUIVI = { EN_ATTENTE: "En attente", REFUSE: "Refusé", VALIDE: "Validé" } as const;
export type StatutSuivi = keyof typeof STATUTS_SUIVI;

export type ElementSuivi = {
  cle: string;
  statut: StatutSuivi;
  categorie: string;
  libelle_autre: string | null;
  /** Dernier mouvement (ISO). */
  date: string;
  detail: string;
  motif: string | null;
  document: DocumentAdministratif | null;
  /** Demande du service RH, avec ou sans fichier : c'est elle qui est relancée. */
  demande: number | null;
  /** Un élément plus récent du même type est en attente ou validé : le relancer n'aurait plus de sens. */
  remplace: boolean;
};

const DETAILS_DEMANDE = { EN_ATTENTE: "Demandé, réponse du salarié attendue", DEPOSE: "Réponse à vérifier par le service RH", REFUSE: "Réponse refusée", VALIDE: "Réponse validée" } as const;

export function reunirDocuments(documents: readonly DocumentAdministratif[], demandes: readonly DemandeDocument[]): ElementSuivi[] {
  const parDocument = new Map(demandes.filter((d) => d.id_document).map((d) => [d.id_document, d]));
  const elements: ElementSuivi[] = [
    ...documents.map((d) => ({
      cle: `d${d.id}`, statut: d.statut, categorie: d.categorie, libelle_autre: d.libelle_autre, date: d.date_validation ?? d.date_refus ?? d.date_depot,
      detail: d.statut === "EN_ATTENTE" ? "Déposé, à vérifier par le service RH" : d.statut === "REFUSE" ? "Document refusé" : "Document validé",
      motif: d.motif_refus, document: d, demande: parDocument.get(d.id)?.id ?? null, remplace: false,
    })),
    // Demande sans fichier : en attente, ou réponse écrite seule.
    ...demandes.filter((d) => !d.id_document || !documents.some((x) => x.id === d.id_document)).map((d) => ({
      cle: `q${d.id}`, statut: d.statut === "DEPOSE" ? ("EN_ATTENTE" as const) : d.statut, categorie: d.type_document_code, libelle_autre: d.libelle_autre,
      date: d.date_traitement ?? d.date_depot ?? d.created_at, detail: DETAILS_DEMANDE[d.statut], motif: d.motif_refus, document: null, demande: d.id, remplace: false,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const type = (e: ElementSuivi) => `${e.categorie}:${(e.libelle_autre ?? "").trim().toLowerCase()}`;
  return elements.map((e, i) => ({ ...e, remplace: e.statut === "REFUSE" && elements.slice(0, i).some((x) => x.statut !== "REFUSE" && type(x) === type(e)) }));
}

/** Filtre instantané des salariés : chaque mot saisi commence un nom, un prénom ou un matricule (casse et accents ignorés). */
export function filtrerSalaries<T extends { id_collaborateur: number; nom: string; prenom: string }>(salaries: readonly T[], saisie: string, max: number): T[] {
  const mots = normaliser(saisie.trim()).split(/\s+/).filter(Boolean);
  if (!mots.length) return [];
  return salaries
    .filter((s) => {
      const cibles = [String(s.id_collaborateur), normaliser(s.nom), normaliser(s.prenom)];
      return mots.every((m) => cibles.some((c) => c.startsWith(m)));
    })
    .slice(0, max);
}
