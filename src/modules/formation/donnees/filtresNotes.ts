import { palier, type Seuils } from "./types";
import type { LigneNote } from "./typesSuivi";

/*
 * Filtres du tableau salariés × compétences (F3-21 à F3-23), partagés par l'écran et l'export (RC-46 : le fichier
 * reprend exactement la vue filtrée). Fonctions pures, utilisables côté serveur et navigateur.
 */

export type StatutFiltreNote = "" | "VALIDEE" | "EN_ATTENTE" | "SOUS_ATTENDU";
export type FiltresNotes = {
  recherche: string;
  service: string;
  famille: string;
  competence: string;
  contrat: string;
  manager: string;
  palier: string;
  min: number;
  max: number;
  statut: StatutFiltreNote;
  collaborateur: string;
};
export const FILTRES_VIDES: FiltresNotes = { recherche: "", service: "", famille: "", competence: "", contrat: "", manager: "", palier: "", min: 0, max: 0, statut: "", collaborateur: "" };
export const STATUTS_FILTRE_NOTE: Record<Exclude<StatutFiltreNote, "">, string> = {
  VALIDEE: "Note validée",
  EN_ATTENTE: "Proposition en attente",
  SOUS_ATTENDU: "Sous le niveau attendu",
};

const NORM = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Valeurs reçues (URL, formulaire, action serveur) ramenées à des filtres sûrs. */
export function normaliserFiltres(x: Partial<Record<keyof FiltresNotes, unknown>>): FiltresNotes {
  const t = (v: unknown) => (typeof v === "string" ? v.slice(0, 120) : "");
  const n = (v: unknown) => {
    const k = Number(v);
    return Number.isInteger(k) && k >= 0 && k <= 10 ? k : 0;
  };
  const statut = t(x.statut);
  return {
    recherche: t(x.recherche),
    service: t(x.service),
    famille: t(x.famille),
    competence: t(x.competence),
    contrat: t(x.contrat),
    manager: t(x.manager),
    palier: t(x.palier),
    min: n(x.min),
    max: n(x.max),
    statut: statut in STATUTS_FILTRE_NOTE ? (statut as StatutFiltreNote) : "",
    collaborateur: t(x.collaborateur),
  };
}

export function filtrerNotes(lignes: LigneNote[], f: FiltresNotes, seuils: Seuils): LigneNote[] {
  const q = NORM(f.recherche.trim());
  return lignes.filter(
    (l) =>
      (!f.service || l.codeService === f.service) &&
      (!f.famille || l.famille === f.famille) &&
      (!f.competence || l.competence === f.competence) &&
      (!f.contrat || l.contrat === f.contrat) &&
      (!f.manager || String(l.idManager ?? "") === f.manager) &&
      (!f.palier || (l.note !== null && palier(l.note, seuils) === f.palier)) &&
      (!f.min || (l.note !== null && l.note >= f.min)) &&
      (!f.max || (l.note !== null && l.note <= f.max)) &&
      (!f.statut || (f.statut === "VALIDEE" ? l.note !== null : f.statut === "EN_ATTENTE" ? !!l.enAttente : l.ecart !== null && l.ecart < 0)) &&
      (!q || NORM(l.salarie).includes(q) || NORM(l.competence).includes(q) || NORM(l.famille).includes(q)) &&
      (!f.collaborateur || String(l.idCollaborateur) === f.collaborateur),
  );
}
