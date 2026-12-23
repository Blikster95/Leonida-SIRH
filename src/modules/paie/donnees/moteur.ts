/**
 * Moteur de calcul d'un bulletin (simulation pédagogique). Fonction pure : aucun accès base, mêmes entrées → même bulletin.
 * Chaque ligne est arrondie au centime avant d'être additionnée : les totaux imprimés sont toujours la somme des lignes.
 */
import { anneesRevolues, palierAtteint, type BlocageHeuresSup, type PalierAnciennete, type Variables } from "./types";

/* ---------- Entrées ---------- */

/** Réglages utiles au calcul, sous le nom de leurs colonnes (`paie_parametres` ou copie figée de la période). */
export type ParametresCalcul = {
  code_idcc: string;
  libelle_idcc: string;
  taux_cotisations_salariales: number;
  taux_cotisations_patronales: number;
  tr_valeur_faciale: number;
  tr_part_employeur_pct: number;
  indemnite_transport_mensuelle: number;
  mutuelle_standard: number;
  mutuelle_option_1: number;
  mutuelle_option_2: number;
  mutuelle_famille_sup: number;
  prevoyance_standard: number;
  prevoyance_avance: number;
  base_jours_absence: number;
  paliers_anciennete_json: PalierAnciennete[];
};

/** Couverture du salarié ; `null` : non adhérent ou non éligible. */
export type ProtectionSociale = {
  mutuelle: { option: "OPTION_1" | "OPTION_2" | null; famille: boolean } | null;
  prevoyance: "STANDARD" | "AVANCE" | null;
};

/** Présence dans le mois. `joursSemaine` : lundi au vendredi, fériés compris ; `joursOuvres` : hors fériés et fermetures. */
export type Presence = { joursSemaine: number; joursSemainePresents: number; joursOuvresPresents: number };

export type EntreesBulletin = {
  annee: number;
  /** Dernier jour du mois, « AAAA-MM-JJ ». */
  finMois: string;
  contrat: { type: string; cycle: string; etp: number; heuresHebdo: number; salaireMensuel: number; ancienneteDepuis: string; blocageHeuresSup: BlocageHeuresSup };
  presence: Presence;
  protection: ProtectionSociale;
  variables: Variables;
};

/* ---------- Résultat ---------- */

/** Montants du bulletin et leur colonne dans `paie_bulletins`. */
export const COLONNES_MONTANTS = {
  salaireBase: "salaire_base",
  primeAnciennete: "prime_anciennete",
  indemniteTransport: "indemnite_transport",
  montantHeuresSup: "montant_heures_sup",
  primePonctuelle: "prime_ponctuelle",
  retenueAbsences: "retenue_absences",
  brutTotal: "brut_total",
  cotisationsSalariales: "cotisations_salariales",
  cotisationsPatronales: "cotisations_patronales",
  mutuelleSalariale: "mutuelle_salariale",
  prevoyanceSalariale: "prevoyance_salariale",
  trPartSalariale: "tr_part_salariale",
  trPartEmployeur: "tr_part_employeur",
  netAPayer: "net_a_payer",
  coutEmployeur: "cout_employeur",
} as const;
export type Montants = Record<keyof typeof COLONNES_MONTANTS, number>;

/** Contenu de `paie_bulletins.detail_json`. */
export type DetailBulletin = {
  version: 1;
  parametres: ParametresCalcul;
  contrat: EntreesBulletin["contrat"] & { heuresMensuelles: number; tauxHoraire: number };
  presence: Presence & { prorata: number };
  anciennete: { annees: number; taux: number };
  heuresSup: { nombre: number; majoration: number };
  prime: { libelle: string };
  absences: { jours: number; tauxJournalier: number; plafonnee: boolean };
  protection: ProtectionSociale;
  titresRestaurant: { nombre: number };
  /** Bases prêtes pour la DSN (Lot 4) : 02 brut déplafonné, 03 brut plafonné, 31 rémunération nette fiscale pédagogique. */
  bases_dsn: { base_02: number; base_03: number; base_31: number; plafond_mensuel: number; annee_plafond: number };
};
export type BulletinCalcule = { montants: Montants; detail: DetailBulletin };

/* ---------- Règles ---------- */

/** Arrondi au centime (demi vers le haut), protégé des erreurs de virgule flottante : 1,005 → 1,01. */
export const arrondir = (n: number, decimales = 2): number => {
  const p = 10 ** decimales;
  return (Math.sign(n) * Math.round(Math.abs(n) * p + 1e-6)) / p + 0;
};
const somme = (...n: number[]) => arrondir(n.reduce((t, x) => t + x, 0));

/**
 * Plafond mensuel de la Sécurité sociale, absent de `paie_parametres`. Une année plus récente que la liste reprend le
 * dernier plafond connu, une plus ancienne le premier : l'année appliquée est conservée dans le détail du bulletin.
 */
const PLAFONDS_MENSUELS: Record<number, number> = { 2024: 3864, 2025: 3925, 2026: 4005, 2027: 4075 };
export function plafondMensuel(annee: number): { annee: number; montant: number } {
  const connues = Object.keys(PLAFONDS_MENSUELS).map(Number);
  const a = Math.min(Math.max(annee, Math.min(...connues)), Math.max(...connues));
  return { annee: a, montant: PLAFONDS_MENSUELS[a] };
}

function partMutuelle(p: ParametresCalcul, m: ProtectionSociale["mutuelle"]): number {
  if (!m) return 0;
  const option = m.option === "OPTION_1" ? p.mutuelle_option_1 : m.option === "OPTION_2" ? p.mutuelle_option_2 : 0;
  return somme(p.mutuelle_standard, option, m.famille ? p.mutuelle_famille_sup : 0);
}

/** Réglages repris dans le détail : ceux du calcul seulement (le contact DSN reste dans la copie figée de la période). */
const parametresUtiles = (p: ParametresCalcul): ParametresCalcul => ({
  code_idcc: p.code_idcc,
  libelle_idcc: p.libelle_idcc,
  taux_cotisations_salariales: p.taux_cotisations_salariales,
  taux_cotisations_patronales: p.taux_cotisations_patronales,
  tr_valeur_faciale: p.tr_valeur_faciale,
  tr_part_employeur_pct: p.tr_part_employeur_pct,
  indemnite_transport_mensuelle: p.indemnite_transport_mensuelle,
  mutuelle_standard: p.mutuelle_standard,
  mutuelle_option_1: p.mutuelle_option_1,
  mutuelle_option_2: p.mutuelle_option_2,
  mutuelle_famille_sup: p.mutuelle_famille_sup,
  prevoyance_standard: p.prevoyance_standard,
  prevoyance_avance: p.prevoyance_avance,
  base_jours_absence: p.base_jours_absence,
  paliers_anciennete_json: p.paliers_anciennete_json,
});

/** Calcule un bulletin. */
export function calculerBulletin(p: ParametresCalcul, e: EntreesBulletin): BulletinCalcule {
  const { contrat, presence, variables } = e;

  // Entrée ou sortie en cours de mois : jours de présence (lundi au vendredi) ÷ base mensuelle, sans dépasser le mois entier.
  const moisEntier = presence.joursSemainePresents >= presence.joursSemaine;
  const prorata = moisEntier ? 1 : Math.min(1, presence.joursSemainePresents / p.base_jours_absence);
  const salaireBase = arrondir(contrat.salaireMensuel * prorata);

  const annees = anneesRevolues(contrat.ancienneteDepuis, e.finMois);
  const tauxAnciennete = palierAtteint(p.paliers_anciennete_json, annees)?.taux ?? 0;
  const primeAnciennete = arrondir((salaireBase * tauxAnciennete) / 100);

  // Heures sup : strictement 0 en forfait jours et en stage, même si une variable subsiste.
  const heuresMensuelles = arrondir(((contrat.heuresHebdo * 52) / 12) * contrat.etp);
  const tauxHoraire = heuresMensuelles > 0 ? arrondir(contrat.salaireMensuel / heuresMensuelles, 4) : 0;
  const heures = contrat.blocageHeuresSup ? 0 : variables.heuresSup;
  const montantHeuresSup = arrondir(heures * tauxHoraire * (1 + variables.tauxHeuresSup / 100));

  // Taux journalier sur le salaire d'un mois entier ; la retenue ne dépasse jamais le salaire de base (mois de 22 ou 23 jours).
  const tauxJournalier = contrat.salaireMensuel / p.base_jours_absence;
  const retenueCalculee = arrondir(variables.absences * tauxJournalier);
  const retenueAbsences = Math.min(retenueCalculee, salaireBase);

  const primePonctuelle = arrondir(variables.prime);
  const brutTotal = somme(salaireBase, primeAnciennete, montantHeuresSup, primePonctuelle, -retenueAbsences);
  const cotisationsSalariales = arrondir((brutTotal * p.taux_cotisations_salariales) / 100);
  const cotisationsPatronales = arrondir((brutTotal * p.taux_cotisations_patronales) / 100);
  const mutuelleSalariale = partMutuelle(p, e.protection.mutuelle);
  const prevoyanceSalariale =
    e.protection.prevoyance === "AVANCE" ? arrondir(p.prevoyance_avance) : e.protection.prevoyance ? arrondir(p.prevoyance_standard) : 0;

  // Un titre par jour ouvré entièrement travaillé ; aucun jour travaillé : ni titre ni indemnité de transport.
  const joursTravailles = Math.max(0, presence.joursOuvresPresents - variables.absences);
  const nombreTitres = Math.floor(joursTravailles);
  const totalTitres = arrondir(nombreTitres * p.tr_valeur_faciale);
  const trPartEmployeur = arrondir((totalTitres * p.tr_part_employeur_pct) / 100);
  const trPartSalariale = somme(totalTitres, -trPartEmployeur);
  const indemniteTransport = joursTravailles > 0 ? arrondir(p.indemnite_transport_mensuelle * prorata) : 0;

  const netAPayer = somme(brutTotal, -cotisationsSalariales, -mutuelleSalariale, -prevoyanceSalariale, -trPartSalariale, indemniteTransport);
  const coutEmployeur = somme(brutTotal, cotisationsPatronales, trPartEmployeur, indemniteTransport);

  const plafond = plafondMensuel(e.annee);
  const plafondApplique = arrondir(plafond.montant * prorata);

  return {
    montants: {
      salaireBase,
      primeAnciennete,
      indemniteTransport,
      montantHeuresSup,
      primePonctuelle,
      retenueAbsences,
      brutTotal,
      cotisationsSalariales,
      cotisationsPatronales,
      mutuelleSalariale,
      prevoyanceSalariale,
      trPartSalariale,
      trPartEmployeur,
      netAPayer,
      coutEmployeur,
    },
    detail: {
      version: 1,
      parametres: parametresUtiles(p),
      contrat: { ...contrat, heuresMensuelles, tauxHoraire },
      presence: { ...presence, prorata: arrondir(prorata, 6) },
      anciennete: { annees, taux: tauxAnciennete },
      heuresSup: { nombre: heures, majoration: variables.tauxHeuresSup },
      prime: { libelle: variables.libellePrime },
      absences: { jours: variables.absences, tauxJournalier: arrondir(tauxJournalier, 4), plafonnee: retenueCalculee > salaireBase },
      protection: e.protection,
      titresRestaurant: { nombre: nombreTitres },
      bases_dsn: {
        base_02: brutTotal,
        base_03: Math.min(brutTotal, plafondApplique),
        // Brut moins cotisations, mutuelle et prévoyance salariales ; titres restaurant et transport n'y entrent pas.
        base_31: somme(brutTotal, -cotisationsSalariales, -mutuelleSalariale, -prevoyanceSalariale),
        plafond_mensuel: plafondApplique,
        annee_plafond: plafond.annee,
      },
    },
  };
}

/** Points à vérifier avant de valider : le calcul reste possible, mais le résultat est inhabituel. */
export function pointsAVerifier({ montants: m, detail: d }: BulletinCalcule): string[] {
  const points: string[] = [];
  if (m.netAPayer < 0) points.push("Net à payer négatif");
  if (d.absences.plafonnee) points.push("Retenue d'absence limitée au salaire de base");
  if (d.presence.prorata < 1) points.push("Entrée ou sortie dans le mois");
  return points;
}
