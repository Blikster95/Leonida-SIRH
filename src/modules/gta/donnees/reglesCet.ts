/**
 * Transfert automatique vers le CET (Lot 1, Espace Utilisateur). Fonction pure, sans base : la page l'appelle pour
 * l'aperçu du bouton et de la modale, la Server Action la rappelle dans sa transaction avec les soldes relus en base.
 * Historique et plafonds en base : `public.gta_transferts_cet` (migration 0030).
 *
 *   - Accès : masqué pour les stagiaires et les freelances ; grisé avant 1 an d'ancienneté (date d'ancienneté ADP,
 *     sinon date d'embauche) ou si rien n'est transférable.
 *   - Jours de repos : 100 % des RTT (cycle à RTT) ou des JDR (forfait jours) restants, demandes en attente déduites.
 *     Un reliquat d'un ancien cycle (salarié passé à 35h) est transférable lui aussi.
 *   - 5e semaine de CP (art. L. 3151-2 du Code du travail) : la part des CP disponibles au-delà de 20 jours ouvrés
 *     conservés, 5 j au plus par année civile.
 *   - Plafond global : 10 j par année civile. Les RTT / JDR passent avant les CP (ils sont perdus au 31/12).
 *   - Chaque part est arrondie à la demi-journée inférieure ; 1 j transféré = 1 j crédité au CET.
 */
import { aUnAnAnciennete, sansCompteursCpRtt, type ProfilEligibilite } from "./eligibilite";
import type { CompteurRepos } from "./reglesRepos";

/** Plafond global des transferts vers le CET, par année civile (jours). */
export const PLAFOND_ANNUEL_CET = 10;
/** 5e semaine de CP : plafond par année civile (jours ouvrés). */
export const PLAFOND_CP_CET = 5;
/** CP à conserver avant tout transfert : 4 semaines, soit 20 jours ouvrés (24 jours ouvrables). */
export const CP_CONSERVES = 20;

/** Tranche RTT / JDR non périmée, dans l'ordre de péremption (celui de `debiterRepos`). */
export type TrancheTransferable = { compteur: CompteurRepos; solde: number };

export type EntreeTransfertCet = {
  profil: Pick<ProfilEligibilite, "typeContrat" | "dateAnciennete">;
  /** Solde CP de la table centrale et jours CP des demandes encore en attente. */
  cp: number;
  cpEnAttente: number;
  /** Tranches RTT / JDR non périmées, de la plus proche de sa péremption à la plus lointaine. */
  tranches: readonly TrancheTransferable[];
  /** Jours RTT / JDR des demandes encore en attente (débités des premières tranches à leur validation). */
  reposEnAttente: number;
  /** Solde CET actuel. */
  cet: number;
  /** Cumul des transferts déjà faits sur l'année civile de `aujourdhui`. */
  dejaTransfere: { total: number; cp: number };
  /** Date du jour à Paris (« AAAA-MM-JJ »). */
  aujourdhui: string;
};

export type DetailTransfertCet = { rtt: number; jdr: number; cp: number; total: number; cetAvant: number; cetApres: number };

/** MASQUE : bouton absent ; DESACTIVE : bouton grisé avec sa raison ; ACTIF : détail exact du transfert. */
export type TransfertCet = { etat: "MASQUE" } | { etat: "DESACTIVE"; raison: string } | ({ etat: "ACTIF" } & DetailTransfertCet);

const centiemes = (n: number) => Math.round(n * 100) / 100;
/** Arrondi à la demi-journée inférieure (au centième près, pour absorber les erreurs de virgule flottante). */
const demiJourneeInferieure = (n: number) => Math.max(0, Math.floor(centiemes(n) * 2) / 2);
const jours = (n: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(n)} j`;

/** Date à laquelle 1 an d'ancienneté est atteint, au format « JJ/MM/AAAA » (29 février : 1er mars). */
function anniversaire(dateAnciennete: string): string {
  const [a, m, j] = dateAnciennete.split("-").map(Number);
  if (!a || !m || !j) return "";
  return new Date(Date.UTC(a + 1, m - 1, j)).toISOString().slice(0, 10).split("-").reverse().join("/");
}

/**
 * Répartit `volume` jours entre RTT et JDR comme `debiterRepos` les débitera : les demandes en attente consomment
 * d'abord les premières tranches, le transfert prend ensuite dans l'ordre de péremption.
 */
function repartirRepos(tranches: readonly TrancheTransferable[], enAttente: number, volume: number): { rtt: number; jdr: number } {
  const part = { RTT: 0, JDR: 0 };
  let attente = centiemes(enAttente);
  let reste = centiemes(volume);
  for (const t of tranches) {
    let solde = centiemes(Math.max(0, t.solde));
    const pris = Math.min(solde, attente);
    attente = centiemes(attente - pris);
    solde = centiemes(solde - pris);
    if (reste <= 0) break;
    const transfere = Math.min(solde, reste);
    part[t.compteur] = centiemes(part[t.compteur] + transfere);
    reste = centiemes(reste - transfere);
  }
  // Écart d'arrondi éventuel : rattaché au compteur de la dernière tranche, comme dans `debiterRepos`.
  const derniere = tranches.at(-1);
  if (reste > 0 && derniere) part[derniere.compteur] = centiemes(part[derniere.compteur] + reste);
  return { rtt: part.RTT, jdr: part.JDR };
}

export function calculerTransfertCet(e: EntreeTransfertCet): TransfertCet {
  if (sansCompteursCpRtt(e.profil)) return { etat: "MASQUE" };
  if (!aUnAnAnciennete(e.profil.dateAnciennete, e.aujourdhui)) {
    const date = anniversaire(e.profil.dateAnciennete);
    return { etat: "DESACTIVE", raison: `Transfert ouvert après 1 an d'ancienneté${date ? ` (dès le ${date})` : ""}` };
  }

  const annee = e.aujourdhui.slice(0, 4);
  const plafondRestant = centiemes(Math.max(0, PLAFOND_ANNUEL_CET - e.dejaTransfere.total));
  if (plafondRestant < 0.5)
    return {
      etat: "DESACTIVE",
      raison: `Plafond annuel atteint : ${jours(e.dejaTransfere.total)} déjà transférés vers le CET en ${annee} (${PLAFOND_ANNUEL_CET} j au plus)`,
    };

  const soldeRepos = e.tranches.reduce((t, x) => t + Math.max(0, x.solde), 0);
  const reposDisponibles = centiemes(Math.max(0, soldeRepos - e.reposEnAttente));
  const cpDisponibles = centiemes(Math.max(0, e.cp - e.cpEnAttente));
  const cpRestantAnnee = centiemes(Math.max(0, PLAFOND_CP_CET - e.dejaTransfere.cp));
  const cinquiemeSemaine = Math.min(cpRestantAnnee, Math.max(0, cpDisponibles - CP_CONSERVES));

  // RTT / JDR d'abord (perdus au 31/12), puis la 5e semaine de CP dans la limite du plafond restant.
  const repos = demiJourneeInferieure(Math.min(reposDisponibles, plafondRestant));
  const cp = demiJourneeInferieure(Math.min(cinquiemeSemaine, plafondRestant - repos));
  const total = centiemes(repos + cp);

  if (total <= 0) {
    const causeRepos = reposDisponibles <= 0 ? "aucun RTT / JDR restant" : "moins d'une demi-journée de RTT / JDR restante";
    const causeCp =
      cpRestantAnnee <= 0
        ? `5e semaine de CP déjà transférée en ${annee}`
        : cpDisponibles <= CP_CONSERVES
          ? `CP disponibles ≤ ${CP_CONSERVES} j`
          : "moins d'une demi-journée de CP au-delà de 20 j";
    return { etat: "DESACTIVE", raison: `Aucun jour transférable : ${causeRepos}, ${causeCp}` };
  }

  const { rtt, jdr } = repartirRepos(e.tranches, e.reposEnAttente, repos);
  const cetAvant = centiemes(e.cet);
  return { etat: "ACTIF", rtt, jdr, cp, total, cetAvant, cetApres: centiemes(cetAvant + total) };
}
