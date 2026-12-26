/** Tickets RH (Lot 5) : règles partagées serveur / navigateur. */

/**
 * Catégories d'avant la migration 0035 : elles sont désormais gérées dans Paramétrage > Catégories de tickets
 * (lues par `lireReferentiels`) ; cette liste ne sert plus que de repli.
 */
export const CATEGORIES_TICKET = {
  PAIE: "Paie & Rémunération",
  CONTRAT: "Contrat & Avenant",
  PROTECTION: "Mutuelle & Prévoyance",
  CONGES: "Congés & Absences",
  ATTESTATION: "Attestation / Document administratif",
  AUTRE: "Autre demande",
} as const;
/** Code d'une catégorie de ticket du Paramétrage. */
export type CategorieTicket = string;

/** Catégorie générale, celle des questions libres. */
export const CATEGORIE_LIBRE = "AUTRE";
/**
 * Catégories du formulaire : la générale en tête, annoncée comme « Question RH ». Le libellé du Paramétrage reste repris ;
 * les listes et le détail d'un ticket l'affichent tel quel.
 */
export const categoriesFormulaire = <T extends { code: string; libelle: string }>(categories: readonly T[]): T[] => [
  ...categories.filter((c) => c.code === CATEGORIE_LIBRE).map((c) => (/question/i.test(c.libelle) ? c : { ...c, libelle: `Question RH / ${c.libelle}` })),
  ...categories.filter((c) => c.code !== CATEGORIE_LIBRE),
];

export const STATUTS_TICKET = {
  OUVERT: "Ouvert",
  EN_COURS: "En cours",
  EN_ATTENTE_REPONSE: "En attente de réponse",
  CLOTURE: "Clôturé",
} as const;
export type StatutTicket = keyof typeof STATUTS_TICKET;

/** Badges pleins, lisibles en thème clair comme sombre : vert pour les tickets actifs, rouge pour les clôturés. */
export const BADGES_TICKET: Record<StatutTicket, string> = {
  OUVERT: "bg-emerald-600 text-white",
  EN_COURS: "bg-emerald-600 text-white",
  EN_ATTENTE_REPONSE: "bg-emerald-600 text-white",
  CLOTURE: "bg-red-600 text-white",
};

export const LONGUEUR_OBJET = 150;
export const LONGUEUR_CORPS = 5000;

/** Tickets des salariés suivis par le service RH : sous-onglet « Suivi ticket » de la brique Communication. */
export const TICKETS_RH = "/communication/tickets";
/** Tickets personnels du salarié connecté : onglet « Mes tickets » de Mes échanges. */
export const TICKETS_PERSO = "/mes-echanges/tickets";
/** Liste des tickets d'une vue (service RH ou personnelle). */
export const cheminTickets = (espace: EspaceTickets) => (espace === "RH" ? TICKETS_RH : TICKETS_PERSO);

/** Sous-onglets : tickets actifs (« En cours ») ou clôturés. */
export type OngletTickets = "OUVERTS" | "CLOTURES";
/** Vue : tickets de l'utilisateur (« Mes tickets ») ou de ses salariés rattachés (service RH). */
export type EspaceTickets = "PERSO" | "RH";

export type LigneTicket = {
  id: number;
  numero_ticket: string;
  /** Pastille orange dans les listes : notification non lue de l'utilisateur sur ce ticket (nouveau message, réponse). */
  a_traiter?: boolean;
  matricule: number;
  nom: string;
  prenom: string;
  code_service: string;
  categorie: CategorieTicket;
  objet: string;
  statut: StatutTicket;
  /** Horodatages ISO (UTC), affichés à l'heure de Paris. */
  date_creation: string;
  date_maj: string;
  date_cloture: string | null;
};

export type PieceTicket = { id: number; nom_fichier: string; type_mime: string; taille_octets: number; morceaux: number };

export type MessageTicket = {
  id: number;
  auteur: number | null;
  auteur_nom: string;
  /** Message du salarié demandeur (sinon réponse du service RH). */
  du_salarie: boolean;
  corps: string;
  date_envoi: string;
  piece: PieceTicket | null;
};

export type DetailTicket = LigneTicket & {
  messages: MessageTicket[];
  /** Rôle de l'utilisateur sur ce ticket : demandeur ou service RH (référent, ou RH_ADMIN). */
  role: "SALARIE" | "RH";
};

export type ResultatTicket = { ok: true; id?: number; message?: string } | { ok: false; erreur: string };

/** Adresse de la liste pour un sous-onglet, une page, une vue et un périmètre donnés. */
export function adresseTickets(onglet: OngletTickets, page: number, espace: EspaceTickets, tous: boolean) {
  const q = new URLSearchParams();
  if (onglet === "CLOTURES") q.set("onglet", "clotures");
  if (page > 1) q.set("page", String(page));
  if (tous) q.set("perimetre", "tous");
  const s = q.toString();
  const base = cheminTickets(espace);
  return s ? `${base}?${s}` : base;
}
