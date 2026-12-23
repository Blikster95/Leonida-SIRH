import { idPositif } from "@/core/outils";
import type { AccesRecrutement } from "./droits";
import type { DroitFiche } from "./fichesUtilisation";
import type { OngletProduction, OngletSalarie, ParamsRecrutement } from "./liens";

/*
 * Écran correspondant à une adresse du module, selon les droits. Source unique des composants (onglet affiché) et de la visite guidée
 * (identifiant de la fiche d'utilisation de l'écran affiché).
 */

export type Vue = { section: "cooptation" | "pilotage"; sous: string | null; ecran: "production" | "salarie" };

const ONGLETS_PILOTAGE = ["demandes", "offres", "candidatures", "tableau"];

/**
 * Espace de l'équipe recrutement : traduit l'adresse (inchangée, donc liens, favoris et notifications restent valables) en onglet
 * principal, sous-onglet et écran à rendre. Sans paramètre : « Pilotage recrutement › Vue d'ensemble ».
 */
export function lireVue(p: ParamsRecrutement, acces: AccesRecrutement): Vue {
  if (p.vue === "production") {
    if (p.onglet === "cooptations" || (!p.onglet && p.cooptation)) return { section: "cooptation", sous: "recues", ecran: "production" };
    if (ONGLETS_PILOTAGE.includes(p.onglet ?? "")) return { section: "pilotage", sous: p.onglet!, ecran: "production" };
    return { section: "pilotage", sous: "accueil", ecran: "production" };
  }
  if (p.onglet === "mes-cooptations") return { section: "cooptation", sous: "mes", ecran: "salarie" };
  if (p.onglet === "suivi-equipe" && acces.managerPoste) return { section: "cooptation", sous: "suivi", ecran: "salarie" };
  if (p.onglet === "offres" || p.offre) return { section: "cooptation", sous: "offres", ecran: "salarie" };
  // Formulaire « Besoin » (création ou suite d'une demande) : rattaché à Pilotage › Demandes.
  if (p.onglet === "besoin") return { section: "pilotage", sous: "demandes", ecran: "salarie" };
  if (p.onglet === "mon-equipe" && acces.manager) return { section: "pilotage", sous: "mon-equipe", ecran: "salarie" };
  return { section: "pilotage", sous: "accueil", ecran: "production" };
}

/** Onglet de l'écran salarié. Lot 2 : un manager arrive sur l'accueil du module ; Besoin et Mon équipe lui sont réservés. */
export function ongletSalarie(p: ParamsRecrutement, { manager, managerPoste, production }: AccesRecrutement): OngletSalarie {
  if (p.onglet === "mes-cooptations") return "mes-cooptations";
  if (p.onglet === "suivi-equipe" && managerPoste) return "suivi-equipe";
  if (p.onglet === "besoin" && (manager || production)) return "besoin";
  if (p.onglet === "mon-equipe" && manager) return "mon-equipe";
  return manager && (p.onglet === "accueil" || (!p.onglet && !p.offre)) ? "accueil" : "offres";
}

const ONGLETS_PRODUCTION: OngletProduction[] = ["demandes", "tableau", "offres", "candidatures", "cooptations"];

export const ongletProduction = (p: ParamsRecrutement): OngletProduction =>
  ONGLETS_PRODUCTION.find((o) => o === p.onglet) ?? (p.cooptation ? "cooptations" : "accueil");

export const droitsVisite = (a: AccesRecrutement): DroitFiche[] => [
  ...(a.production ? (["equipe"] as const) : []),
  ...(a.manager ? (["manager"] as const) : []),
  ...(a.manager && !a.production ? (["managerSeul"] as const) : []),
  ...(a.managerPoste ? (["managerPoste"] as const) : []),
];

/** Identifiant (fiche d'utilisation) de l'écran réellement affiché. */
export function ecranAffiche(a: AccesRecrutement, p: ParamsRecrutement): string {
  if (a.production && lireVue(p, a).ecran === "production")
    switch (ongletProduction(p)) {
      case "demandes":
        return idPositif(p.demande) ? "recrutement-demande-fiche" : p.affichage === "processus" ? "recrutement-processus" : "recrutement-demandes";
      case "tableau":
        return "recrutement-indicateurs";
      case "offres":
        return p.nouvelle === "1" ? "recrutement-offre-creation" : idPositif(p.offre) ? "recrutement-offre-gestion" : "recrutement-offres";
      case "candidatures":
        return idPositif(p.candidature) ? "recrutement-candidature-fiche" : p.nouvelle === "1" ? "recrutement-candidature-saisie" : "recrutement-candidatures";
      case "cooptations":
        return idPositif(p.cooptation) ? "recrutement-cooptation-fiche" : "recrutement-cooptations-recues";
      default:
        return "recrutement-vue-ensemble";
    }
  switch (ongletSalarie(p, a)) {
    case "accueil":
      return "recrutement-accueil-manager";
    case "besoin":
      return idPositif(p.demande) ? "recrutement-besoin-demande" : p.nouvelle === "1" ? "recrutement-besoin-saisie" : "recrutement-besoin";
    case "mon-equipe":
      return idPositif(p.candidature) ? "recrutement-mon-equipe-candidat" : idPositif(p.offre) ? "recrutement-mon-equipe-poste" : "recrutement-mon-equipe";
    case "mes-cooptations":
      return "recrutement-mes-cooptations";
    case "suivi-equipe":
      return "recrutement-suivi-equipe";
    default:
      return p.offre ? "recrutement-offre-coopter" : "recrutement-offres-coopter";
  }
}
