/**
 * Repères IDCC 1513 de la GTA (serveur et navigateur) : rappels de périmètre et hypothèses de simulation pour la Paie.
 * Uniquement des volumes (heures, jours) lus dans les demandes validées : aucun taux conventionnel n'est écrit ici, et
 * rien ne modifie les compteurs ni le calcul des jours ouvrés.
 */
import { bornesMois, joursFeries, joursOuvresDansMois, numeroJour, rangSemaine, type Fermetures } from "./calendrier";
import type { Demande } from "./types";

export const VIGILANCE_IDCC =
  "L'IDCC 1513 (brochure 3247) vise les eaux embouteillées, les boissons rafraîchissantes sans alcool et la bière. " +
  "Ce n'est pas une convention générique de l'agroalimentaire : son application dépend de l'activité principale réelle de l'entreprise.";

export const NOTE_HYPOTHESES =
  "Volumes indicatifs, sans taux ni montant : les contreparties sont à fixer dans la simulation Paie, d'après le texte conventionnel " +
  "en vigueur et les accords d'entreprise. Aucun compteur n'est modifié.";

export type HypothesesIdcc = {
  /** Heures sup déclarées sur une seule date, un dimanche ou un jour férié légal. */
  dimancheFerie: number;
  /** Heures sup déclarées sur plusieurs jours dont un dimanche ou un férié : la part exacte n'est pas connue. */
  aVerifier: number;
  /** Jours ouvrés de repos compensateur et de RCE pris dans le mois. */
  reposCompensateur: number;
};

export const hypothesesVides = (): HypothesesIdcc => ({ dimancheFerie: 0, aVerifier: 0, reposCompensateur: 0 });

const estDimancheOuFerie = (n: number) =>
  rangSemaine(n) === 6 || joursFeries(new Date(n * 86_400_000).getUTCFullYear()).has(n);

type DemandeHypothese = Pick<Demande, "type" | "statut" | "dateDebut" | "demiJourneeDebut" | "dateFin" | "demiJourneeFin" | "nbHeures">;

/**
 * Hypothèses du mois pour les demandes d'un salarié ; seules les demandes validées comptent. Les heures sup sont
 * rattachées au mois de leur date de début, comme dans le récapitulatif des variables. Les heures de nuit ne sont
 * pas saisies dans la GTA : elles ne sont jamais estimées.
 */
export function calculerHypotheses(demandes: readonly DemandeHypothese[], mois: string, f: Fermetures): HypothesesIdcc {
  const h = hypothesesVides();
  const { debut, fin } = bornesMois(mois);
  for (const d of demandes) {
    if (d.statut !== "VALIDEE") continue;
    if (d.type === "REPOS_COMPENSATEUR" || d.type === "RCE") h.reposCompensateur += joursOuvresDansMois(d, mois, f);
    if (d.type !== "HEURES_SUP" || d.dateDebut < debut || d.dateDebut > fin) continue;
    const de = numeroJour(d.dateDebut);
    const a = numeroJour(d.dateFin);
    if (de === null || a === null) continue;
    let concerne = false;
    for (let n = de; n <= a && !concerne; n++) concerne = estDimancheOuFerie(n);
    if (concerne) h[de === a ? "dimancheFerie" : "aVerifier"] += d.nbHeures ?? 0;
  }
  return h;
}
