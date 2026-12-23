import type { Role } from "@/core/auth/session";
import type { FicheAssistant, Passage } from "./types";

/*
 * Les fiches d'utilisation existent sous deux formes : détaillée (`etapesProcess`, `reglesEtBlocages`, `questionsFrequentes`…) et
 * simple (`actionsPrincipales`, `processEtapes`, `reglesCles`). L'assistant les lit au même format, sans réécrire leurs textes.
 */
export type FicheSource = {
  id: string;
  onglet?: string | null;
  sousOnglet?: string | null;
  titre?: string;
  chemin?: string;
  rolesAutorises: Role[];
  services?: string[];
  droits?: string[];
  objectif: string;
  motsCles: string[];
  prerequis?: string[];
  etapesProcess?: { titre: string; etapes: string[] }[];
  reglesEtBlocages?: string[];
  actionsDisponibles?: { libelle: string; effet: string }[];
  questionsFrequentes?: { question: string; reponse: string }[];
  sourceDonnees?: string[];
  droitsAcces?: { profil: string; acces: string }[];
  actionsPrincipales?: string[];
  processEtapes?: string[];
  reglesCles?: string[];
  rubriques?: { nom: string; description: string; rolesAutorises: Role[]; services?: string[] }[];
};

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** « Pour annuler une demande : cliquez… » est une procédure à part entière, au milieu des étapes d'une fiche simple. */
function decouperEtapes(nom: string, etapes: string[]): Passage[] {
  const suite: string[] = [];
  const parties: Passage[] = [];
  for (const e of etapes) {
    const m = /^Pour ([^:]{8,90}) : (.+)$/.exec(e);
    if (m) parties.push({ genre: "process", titre: majuscule(m[1]), lignes: [majuscule(m[2])] });
    else suite.push(e);
  }
  return suite.length ? [{ genre: "process", titre: `${nom} : les étapes`, lignes: suite }, ...parties] : parties;
}

/** Origine des données en clair : les noms de tables ne disent rien à un salarié. */
const sansTable = (source: string) =>
  source
    .replace(/\s*\([^)]*(_[^)]*|collaborateurs|alertes)\)/g, "")
    .replace(/\s*:?\s*\b[a-z]+_[a-z_]+\b.*$/, "")
    .trim();

export function normaliser(
  espace: string,
  fiche: FicheSource,
  { href, droits = null, variante }: { href: string | null; droits?: string[] | null; variante?: FicheAssistant["variante"] },
): FicheAssistant {
  const onglet = [fiche.onglet ?? fiche.titre, fiche.sousOnglet].filter(Boolean).join(" > ") || null;
  const nom = onglet ?? espace;
  const simples = (genre: Passage["genre"], lignes: string[] = []): Passage[] => lignes.map((l) => ({ genre, titre: "", lignes: [l] }));
  const sources = [...new Set((fiche.sourceDonnees ?? []).map(sansTable).filter(Boolean))];
  return {
    id: fiche.id,
    espace,
    onglet,
    chemin: fiche.chemin ?? (onglet && onglet !== espace && !onglet.startsWith(espace) ? `${espace} > ${onglet}` : nom),
    href,
    roles: fiche.rolesAutorises,
    services: fiche.services ?? [],
    droits,
    variante,
    motsCles: fiche.motsCles,
    passages: [
      { genre: "objectif", titre: "", lignes: [fiche.objectif] },
      ...(fiche.questionsFrequentes ?? []).map((q): Passage => ({ genre: "question", titre: q.question, lignes: [q.reponse] })),
      ...(fiche.etapesProcess ?? []).map((p): Passage => ({ genre: "process", titre: p.titre, lignes: p.etapes })),
      ...decouperEtapes(nom, fiche.processEtapes ?? []),
      ...(fiche.actionsDisponibles ?? []).map((a): Passage => ({ genre: "action", titre: a.libelle, lignes: [a.effet] })),
      ...(fiche.rubriques ?? []).map((r): Passage => ({ genre: "action", titre: r.nom, lignes: [r.description], roles: r.rolesAutorises, services: r.services ?? [] })),
      ...simples("action", fiche.actionsPrincipales),
      ...simples("regle", fiche.reglesEtBlocages),
      ...simples("regle", fiche.reglesCles),
      ...simples("prerequis", fiche.prerequis),
      ...(fiche.droitsAcces ?? []).map((d): Passage => ({ genre: "acces", titre: "Droits d'accès", lignes: [d.acces], public: d.profil })),
      ...(sources.length ? [{ genre: "source" as const, titre: "Origine des données", lignes: sources }] : []),
    ],
  };
}
