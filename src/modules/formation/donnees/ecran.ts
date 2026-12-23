import type { AccesFormation } from "./droits";
import type { DroitFiche } from "./fichesUtilisation";
import type { OngletFormation, ParamsFormation } from "./liens";

/*
 * Visite guidée : écran réellement affiché (identifiant de sa fiche d'utilisation) et droits du compte. Mêmes règles que les écrans,
 * dont la vue par défaut dépend des droits (Besoins, Compétences, Gestion).
 */

const identifiant = (v?: string) => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0;
};

export const droitsVisite = (a: AccesFormation): DroitFiche[] => [
  ...(a.manager ? (["manager"] as const) : []),
  ...(a.gestion ? (["gestion"] as const) : []),
  ...(a.parametrage ? (["parametrage"] as const) : []),
  ...(a.budget ? (["budget"] as const) : []),
  ...(a.enveloppes ? (["enveloppes"] as const) : []),
  ...(a.expertises.length ? (["expert"] as const) : []),
];

export function ecranAffiche(a: AccesFormation, onglet: OngletFormation, p: ParamsFormation, besoinsAValider: number): string {
  const vue = (choix: Record<string, boolean>, defaut: string) => (p.vue && choix[p.vue] ? p.vue : defaut);
  switch (onglet) {
    case "catalogue":
      return identifiant(p.formation) ? "formation-fiche" : "formation-catalogue";
    case "besoins": {
      if (identifiant(p.besoin)) return "formation-besoin";
      const pilote = a.manager || a.gestion;
      return `formation-besoins-${vue({ mes: true, equipe: a.manager, avalider: pilote, tous: a.gestion, nouveau: pilote }, besoinsAValider ? "avalider" : "mes")}`;
    }
    case "suivi":
      return `formation-suivi-${vue({ mes: true, equipe: a.manager, pilotage: a.gestion }, "mes")}`;
    case "competences": {
      const pilote = a.manager || a.gestion || a.parametrage;
      const choix = { mes: true, radar: true, tableau: pilote, fiche: pilote, carte: pilote, analyses: pilote, validations: pilote, referentiel: a.parametrage };
      return `formation-competences-${vue(choix, pilote ? "tableau" : "mes")}`;
    }
    case "propositions":
      if (identifiant(p.proposition)) return "formation-proposition";
      return p.nouvelle === "1" && a.expertises.length ? "formation-proposition-nouvelle" : "formation-propositions";
    case "gestion": {
      const choisie = a.gestion ? vue({ formations: true, demandes: true, propositions: true, listes: true, journal: true }, "formations") : "listes";
      return choisie === "formations" && (identifiant(p.formation) || p.nouvelle === "1") ? "formation-gestion-edition" : `formation-gestion-${choisie}`;
    }
    default:
      return `formation-${onglet}`;
  }
}
