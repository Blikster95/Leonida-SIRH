/** Règles de l'intégration, partagées écran / serveur, sans accès à la base. */

/** Checklist d'arrivée de chaque salarié. Ajouter un élément : une ligne ici suffit. */
export const ELEMENTS = [
  { code: "BADGE", libelle: "Badge" },
  { code: "PC", libelle: "PC" },
  { code: "ACCES", libelle: "Accès" },
  { code: "SOURIS", libelle: "Souris" },
  { code: "CASQUE", libelle: "Casque" },
  { code: "EPI", libelle: "EPI" },
] as const;

export const STATUTS_ELEMENT = { EN_ATTENTE: "En attente", A_COMMANDER: "À commander", PRET: "Prêt", REMIS: "Remis" } as const;
export type StatutElement = keyof typeof STATUTS_ELEMENT;
export const estStatutElement = (v: unknown): v is StatutElement => typeof v === "string" && Object.hasOwn(STATUTS_ELEMENT, v);

export const DEMI_JOURNEES = { MATIN: "Matin", APRES_MIDI: "Après-midi" } as const;
export type DemiJournee = keyof typeof DEMI_JOURNEES;
export const estDemiJournee = (v: unknown): v is DemiJournee => typeof v === "string" && Object.hasOwn(DEMI_JOURNEES, v);
/** La journée d'intégration peut aussi occuper toute la journée. */
export const CRENEAUX_JOURNEE = { JOURNEE: "Journée entière", ...DEMI_JOURNEES } as const;
export type CreneauJournee = keyof typeof CRENEAUX_JOURNEE;
export const estCreneauJournee = (v: unknown): v is CreneauJournee => typeof v === "string" && Object.hasOwn(CRENEAUX_JOURNEE, v);

export const TYPES_ENTRETIEN = {
  MI_PARCOURS: "Entretien de mi-parcours",
  FIN_14J: "Entretien de fin d'essai",
  RENOUVELLEMENT_21J: "Entretien après renouvellement",
} as const;
export type TypeEntretien = keyof typeof TYPES_ENTRETIEN;
/** Règle de date, affichée sous chaque entretien. */
export const REGLES_ENTRETIEN: Record<TypeEntretien, string> = {
  MI_PARCOURS: "À la moitié de la période d'essai",
  FIN_14J: "14 jours avant la fin de la période d'essai",
  RENOUVELLEMENT_21J: "21 jours avant la nouvelle fin",
};
export const STATUTS_ENTRETIEN = { A_VALIDER: "À valider par le manager", VALIDE: "Validé par le manager" } as const;
export type StatutEntretien = keyof typeof STATUTS_ENTRETIEN;

const JOUR_MS = 86_400_000;
export const ajouterJours = (iso: string, n: number) => new Date(Date.parse(iso) + n * JOUR_MS).toISOString().slice(0, 10);

/** Premier jour ouvré à partir de la date, elle comprise ; `sens` -1 : dernier jour ouvré avant elle. */
function versJourOuvre(iso: string, ouvre: (iso: string) => boolean, sens: 1 | -1): string {
  let jour = iso;
  for (let i = 0; i < 31 && !ouvre(jour); i++) jour = ajouterJours(jour, sens);
  return jour;
}

export type EntretienAttendu = { type: TypeEntretien; date: string; finEssai: string };

/**
 * Entretiens d'une période d'essai ; aucun pour un CDD, ni sans période d'essai (stage).
 * - Mi-parcours : à la moitié ; un jour non ouvré (week-end, férié) est reporté au premier jour ouvré suivant.
 * - Fin : 14 jours avant la fin initiale. Renouvellement (CDI) : 21 jours avant la nouvelle fin. Un jour non ouvré est avancé au jour
 *   ouvré précédent, pour garder au moins ce délai.
 */
export function entretiensAttendus(
  e: { contrat: string; debut: string; fin: string | null; /** Fin d'essai après renouvellement, sinon null. */ finRenouvelee: string | null },
  ouvre: (iso: string) => boolean,
): EntretienAttendu[] {
  if (e.contrat === "CDD" || !e.fin || e.fin <= e.debut) return [];
  const moitie = Math.floor((Date.parse(e.fin) - Date.parse(e.debut)) / JOUR_MS / 2);
  const liste: EntretienAttendu[] = [
    { type: "MI_PARCOURS", date: versJourOuvre(ajouterJours(e.debut, moitie), ouvre, 1), finEssai: e.fin },
    { type: "FIN_14J", date: versJourOuvre(ajouterJours(e.fin, -14), ouvre, -1), finEssai: e.fin },
  ];
  if (e.contrat === "CDI" && e.finRenouvelee) {
    liste.push({ type: "RENOUVELLEMENT_21J", date: versJourOuvre(ajouterJours(e.finRenouvelee, -21), ouvre, -1), finEssai: e.finRenouvelee });
  }
  // Essai très court : un entretien ne précède jamais l'arrivée.
  return liste.filter((x) => x.date >= e.debut);
}

/* Adresses, aussi utilisées comme liens des notifications (voir le déclencheur de la migration 0064). */
export const INTEGRATION = "/parcours?onglet=integration";
export const lienIntegration = (salarie: number) => `${INTEGRATION}&salarie=${salarie}`;
export const ENTRETIENS_EQUIPE = "/parcours/entretiens";
export const lienEntretien = (id: number) => `${ENTRETIENS_EQUIPE}?entretien=${id}`;
export const MON_ESPACE = "/administration/mon-dossier?onglet=espace";
