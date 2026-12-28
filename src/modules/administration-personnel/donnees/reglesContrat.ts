/** Règles et types des périodes de contrat, partagés serveur / navigateur. */

export const TYPES_CONTRAT = ["CDI", "CDD", "Alternance", "Stage"] as const;
export type TypeContrat = (typeof TYPES_CONTRAT)[number];

export const CATEGORIES = { EMPLOYE: "Employé", TAM: "Technicien agent de maîtrise (TAM)", CADRE: "Cadre" } as const;
export type Categorie = keyof typeof CATEGORIES;
export const CATEGORIES_COURTES: Record<Categorie, string> = { EMPLOYE: "Employé", TAM: "TAM", CADRE: "Cadre" };

export const STATUTS = { CADRE: "Cadre", NON_CADRE: "Non-cadre" } as const;
export type Statut = keyof typeof STATUTS;

/** Durée initiale de la période d'essai (mois), renouvelable une fois pour une durée équivalente (Code du travail). */
export const MOIS_ESSAI: Record<Categorie, number> = { EMPLOYE: 2, TAM: 3, CADRE: 4 };

/** Période telle qu'enregistrée (dates ISO « AAAA-MM-JJ »). */
export type Periode = {
  id: number;
  type_contrat: TypeContrat;
  date_debut: string;
  date_fin: string | null;
  code_service: string;
  intitule_poste: string;
  categorie: Categorie;
  statut_cadre: Statut;
  cycle_travail: string;
  etp: number | null;
  salaire_brut: number | null;
  essai_fin_prevue: string | null;
  essai_conserve: boolean;
  essai_fin_manuelle: string | null;
  essai_renouvelable: boolean;
  anciennete_manuelle: string | null;
  lieu_travail: string | null;
  /** Motif de l'avenant qui a ouvert la période (null sinon). */
  avenant_motif: MotifAvenant | null;
  /** Rattachements (matricules) : manager, RH référent, RRH référent. */
  manager_id: number | null;
  rh_referent_id: number | null;
  rrh_referent_id: number | null;
};

/** Valeurs du formulaire (texte, comme les champs) ; sert aussi au copier / coller. */
export type ValeursPeriode = {
  type_contrat: TypeContrat;
  date_debut: string;
  date_fin: string;
  code_service: string;
  intitule_poste: string;
  categorie: Categorie;
  statut_cadre: Statut;
  cycle_travail: string;
  etp: string;
  salaire_brut: string;
  essai_conserve: boolean;
  essai_fin_prevue: string;
  essai_manuel: boolean;
  essai_fin_manuelle: string;
  essai_renouvelable: boolean;
  anciennete_manuelle: string;
  lieu_travail: string;
  /** Matricules en texte (« » = aucun), comme les menus déroulants. */
  manager_id: string;
  rh_referent_id: string;
  rrh_referent_id: string;
};

const texteId = (id: number | null | undefined) => (id ? String(id) : "");

export const versValeurs = (p: Periode): ValeursPeriode => ({
  type_contrat: p.type_contrat,
  date_debut: p.date_debut,
  date_fin: p.date_fin ?? "",
  code_service: p.code_service,
  intitule_poste: p.intitule_poste,
  categorie: p.categorie,
  statut_cadre: p.statut_cadre,
  cycle_travail: p.cycle_travail,
  etp: p.etp === null ? "" : p.etp.toFixed(2),
  salaire_brut: p.salaire_brut === null ? "" : String(p.salaire_brut),
  essai_conserve: p.essai_conserve,
  essai_fin_prevue: p.essai_fin_prevue ?? "",
  essai_manuel: p.essai_fin_manuelle !== null,
  essai_fin_manuelle: p.essai_fin_manuelle ?? "",
  essai_renouvelable: p.essai_renouvelable,
  anciennete_manuelle: p.anciennete_manuelle ?? "",
  lieu_travail: p.lieu_travail ?? "",
  manager_id: texteId(p.manager_id),
  rh_referent_id: texteId(p.rh_referent_id),
  rrh_referent_id: texteId(p.rrh_referent_id),
});

/**
 * Période vierge (« Nouvelle période ») ; le service, le poste, le cycle et les rattachements (manager, RH et RRH
 * référents) reprennent ceux de la période affichée ou, sans période, ceux du salarié.
 */
export const valeursVierges = (base: {
  code_service: string;
  intitule_poste: string;
  cycle_travail: string;
  lieu_travail?: string | null;
  manager_id?: number | null;
  id_manager?: number | null;
  rh_referent_id?: number | null;
  rrh_referent_id?: number | null;
}): ValeursPeriode => ({
  type_contrat: "CDI",
  date_debut: "",
  date_fin: "",
  code_service: base.code_service,
  intitule_poste: base.intitule_poste,
  categorie: "EMPLOYE",
  statut_cadre: "NON_CADRE",
  cycle_travail: base.cycle_travail,
  etp: "",
  salaire_brut: "",
  essai_conserve: false,
  essai_fin_prevue: "",
  essai_manuel: false,
  essai_fin_manuelle: "",
  essai_renouvelable: false,
  anciennete_manuelle: "",
  lieu_travail: base.lieu_travail ?? "",
  manager_id: texteId(base.manager_id ?? base.id_manager),
  rh_referent_id: texteId(base.rh_referent_id),
  rrh_referent_id: texteId(base.rrh_referent_id),
});

/** Salarié proposable dans les menus Manager, RH référent et RRH référent. */
export type Rattachable = { id: number; nom: string; prenom: string; intitule_poste: string; code_service: string };

/** Listes des menus de rattachement, préparées côté serveur (salariés présents uniquement). */
export type Rattachables = {
  /** Encadrants : profil manager, poste de responsable / directeur / chef, ou au moins un subordonné présent. */
  managers: Rattachable[];
  /** Service RH, poste « Gestionnaire administration du personnel ». */
  rh: Rattachable[];
  /** Service RH, poste « Responsable administration du personnel » (à défaut Responsable RH / RRH). */
  rrh: Rattachable[];
  /** Salariés déjà rattachés aux périodes, même hors listes (sortis, autre service) : libellés de leurs valeurs. */
  references: Rattachable[];
};

/** Postes ouvrant droit aux menus RH référent / RRH référent (comparaison en minuscules). */
export const POSTE_RH_REFERENT = "gestionnaire administration du personnel";
export const POSTES_RRH = ["responsable administration du personnel", "responsable rh", "rrh"];

/** Âge révolu à une date (AAAA-MM-JJ) ; null si la date de naissance est absente ou invalide. */
export function ageRevolu(naissance: string | null | undefined, aujourdhui: string): number | null {
  if (!estDate(naissance) || !estDate(aujourdhui) || naissance > aujourdhui) return null;
  const [a, m, j] = naissance.split("-").map(Number);
  const [ra, rm, rj] = aujourdhui.split("-").map(Number);
  return ra - a - (rm < m || (rm === m && rj < j) ? 1 : 0);
}

/** « (34 ans) » à placer après une date de naissance ; vide si l'âge n'est pas calculable. */
export const libelleAge = (naissance: string | null | undefined, aujourdhui: string) => {
  const n = ageRevolu(naissance, aujourdhui);
  return n === null ? "" : `(${n} an${n >= 2 ? "s" : ""})`;
};

/** Date « AAAA-MM-JJ » qui existe : « 2027-02-31 », que JavaScript lirait comme le 3 mars, est refusée. */
export const estDate = (s: unknown): s is string => {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
};

/** Ajoute des mois à une date ISO ; le jour est ramené au dernier jour du mois si besoin (31/01 + 1 mois = 28/02). */
export function ajouterMois(iso: string, mois: number): string {
  const [a, m, j] = iso.split("-").map(Number);
  const cible = new Date(Date.UTC(a, m - 1 + mois, 1));
  const dernier = new Date(Date.UTC(cible.getUTCFullYear(), cible.getUTCMonth() + 1, 0)).getUTCDate();
  cible.setUTCDate(Math.min(j, dernier));
  return cible.toISOString().slice(0, 10);
}

export function ajouterJours(iso: string, jours: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + jours);
  return d.toISOString().slice(0, 10);
}

/** Alternance : durée d'essai indicative, en jours calendaires (apprentissage : 45 jours de formation pratique en entreprise). */
export const JOURS_ESSAI_ALTERNANCE = 45;

/**
 * Fin de période d'essai prévisionnelle, selon le contrat (Code du travail) :
 * - CDI : début + 2 (Employé), 3 (TAM) ou 4 mois (Cadre) ;
 * - CDD : un jour par semaine de contrat, au plus 2 semaines jusqu'à 6 mois et 1 mois au-delà ; inconnue sans date de fin ;
 * - alternance : 45 jours ; stage : aucune.
 * Avant report au jour ouvré suivant (`finEssaiPrevue`).
 */
function finEssaiCalendaire(v: ValeursEssai): string | null {
  if (v.essai_conserve) return v.essai_fin_prevue || null;
  if (!estDate(v.date_debut) || v.type_contrat === "Stage") return null;
  if (v.type_contrat === "Alternance") return ajouterJours(v.date_debut, JOURS_ESSAI_ALTERNANCE);
  if (v.type_contrat === "CDD") {
    if (!estDate(v.date_fin) || v.date_fin < v.date_debut) return null;
    const jours = (Date.parse(v.date_fin) - Date.parse(v.date_debut)) / 86_400_000 + 1;
    const parSemaine = ajouterJours(v.date_debut, Math.ceil(jours / 7));
    const plafond = v.date_fin < ajouterMois(v.date_debut, 6) ? ajouterJours(v.date_debut, 14) : ajouterMois(v.date_debut, 1);
    return parSemaine < plafond ? parSemaine : plafond;
  }
  return ajouterMois(v.date_debut, MOIS_ESSAI[v.categorie]);
}

type ValeursEssai = Pick<ValeursPeriode, "type_contrat" | "date_debut" | "date_fin" | "categorie" | "essai_conserve" | "essai_fin_prevue">;
/** Premier jour ouvré à partir d'une date, elle comprise : lu dans le calendrier de la GTA par `lireReport` (`finEssai.ts`, serveur). */
export type Report = (iso: string) => string;

/**
 * Fin de période d'essai enregistrée : `finEssaiCalendaire`, reportée au jour ouvré suivant si elle tombe un week-end, un jour férié ou une
 * fermeture, sans dépasser la fin du contrat. Une date conservée d'une embauche initiale (passage en CDI) n'est jamais recalculée.
 */
export function finEssaiPrevue(v: ValeursEssai, reporter: Report): string | null {
  const fin = finEssaiCalendaire(v);
  if (!fin || v.essai_conserve) return fin;
  const reportee = reporter(fin);
  return v.type_contrat !== "CDI" && estDate(v.date_fin) && reportee > v.date_fin ? fin : reportee;
}

/** Règle appliquée par `finEssaiPrevue`, en clair. */
export const libelleEssai = (contrat: TypeContrat, categorie: Categorie) => {
  if (contrat === "Stage") return "aucune pour un stage";
  const duree = contrat === "CDI" ? `${MOIS_ESSAI[categorie]} mois`
    : contrat === "CDD" ? "1 jour par semaine de contrat, au plus 2 semaines (1 mois si le contrat dépasse 6 mois)"
      : `${JOURS_ESSAI_ALTERNANCE} jours`;
  return `${duree}, fin reportée au jour ouvré suivant si besoin`;
};

/** Fin de période d'essai renouvelée : durée initiale doublée (4, 6 ou 8 mois au total), puis même report. CDI seulement. */
export function finEssaiRenouvelee(v: ValeursEssai, reporter: Report): string | null {
  const initiale = v.type_contrat === "CDI" ? finEssaiCalendaire(v) : null;
  return initiale ? reporter(ajouterMois(initiale, MOIS_ESSAI[v.categorie])) : null;
}

/** Date du jour (AAAA-MM-JJ) à Paris, calculée côté serveur pour un rendu identique serveur / navigateur. */

/**
 * Ancienneté en années décimales (2 décimales, virgule) : écart en jours entre la date d'ancienneté
 * prioritaire et le jour, divisé par 365,25. Une date future ou invalide donne « 0,00 an ».
 */
export function ancienneteDecimale(dateAnciennete: string | null | undefined, aujourdhui: string): string {
  const jours = estDate(dateAnciennete) && estDate(aujourdhui)
    ? (Date.parse(`${aujourdhui}T00:00:00Z`) - Date.parse(`${dateAnciennete}T00:00:00Z`)) / 86_400_000
    : 0;
  const annees = Math.round((Math.max(0, jours) / 365.25) * 100) / 100;
  return `${annees.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${annees >= 2 ? "ans" : "an"}`;
}

/** Colonne « Horaire hebdo » de l'historique. */
export const horaireHebdo = (c: { heures_hebdo: number | null; est_forfait_jours: boolean } | undefined, code: string) =>
  !c ? code : c.est_forfait_jours ? "Forfait jours" : (c.heures_hebdo ?? 0).toLocaleString("fr-FR");

export type CycleContrat = { code: string; libelle: string; heures_hebdo: number | null; est_forfait_jours: boolean };

/** Résultat des actions sur les périodes : la liste à jour et la période à afficher. */
export type ResultatContrat = { ok: true; periodes: Periode[]; selection: number | null } | { ok: false; erreur: string };

/** Avenant au contrat : 6 motifs, une seule modification par avenant. */
export const MOTIFS_AVENANT = {
  CYCLE: "Changement de cycle horaire",
  REMUNERATION: "Changement de rémunération",
  CATEGORIE: "Changement de catégorie professionnelle",
  POSTE: "Changement de poste",
  SERVICE: "Changement de service (incluant un changement de poste)",
  LIEU: "Mobilité géographique / lieu de travail",
} as const;
export type MotifAvenant = keyof typeof MOTIFS_AVENANT;

/**
 * `valeur` : nouveau cycle, salaire brut, catégorie, poste ou lieu selon le motif ;
 * pour SERVICE, `code_service` porte le nouveau service et `valeur` le poste rattaché.
 */
export type Avenant = { motif: MotifAvenant; valeur: string; code_service: string; date_effet: string };

/** Contrôle de la date d'effet, identique dans la modale et côté serveur. */
export function erreurDateEffet(effet: string, periode: Pick<Periode, "date_debut" | "date_fin">): string | null {
  if (!estDate(effet)) return "Saisissez la date d'effet de l'avenant.";
  const fr = (d: string) => d.split("-").reverse().join("/");
  if (effet < periode.date_debut) {
    return `La date d'effet ne peut pas être antérieure au début de la période actuelle (${fr(periode.date_debut)}).`;
  }
  if (effet === periode.date_debut) {
    return `La période actuelle commence le ${fr(periode.date_debut)} : choisissez une date d'effet postérieure, ou modifiez directement la période.`;
  }
  if (periode.date_fin && effet > periode.date_fin) {
    return `La date d'effet dépasse la fin du contrat actuel (${fr(periode.date_fin)}).`;
  }
  return null;
}

/** Salaire saisi (« 2 850,50 ») en nombre, ou null s'il est invalide. */
export function lireSalaire(texte: string): number | null {
  const t = String(texte ?? "").trim().replace(/\s/g, "").replace(",", ".");
  const n = t === "" ? NaN : Number(t);
  return Number.isFinite(n) && n >= 0 && n < 1e8 ? Math.round(n * 100) / 100 : null;
}
