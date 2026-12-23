/*
 * Adresses internes du module, toutes sous `/recrutement` (une seule route Next.js, sous-onglets en paramètres) :
 *   écran salarié    : /recrutement[?onglet=accueil|offres|mes-cooptations|suivi-equipe|besoin|mon-equipe][&archive=1]
 *                      [&offre=ID][&coopter=1][&service=…&contrat=…&lieu=…][&demande=ID|nouvelle=1][&candidature=ID]
 *   écran production : /recrutement?vue=production[&onglet=accueil|demandes|tableau|offres|candidatures|cooptations]
 *                      [&offre=ID][&demande=ID][&candidature=ID][&cooptation=ID][&archive=1][filtres…]
 * Sans onglet : accueil adapté au profil (L2-N01), ou catalogue des offres pour un collaborateur.
 */

export type ParamsRecrutement = {
  vue?: string;
  onglet?: string;
  offre?: string;
  cooptation?: string;
  coopter?: string;
  service?: string;
  contrat?: string;
  lieu?: string;
  statut?: string;
  du?: string;
  au?: string;
  filtre?: string;
  depot?: string;
  archive?: string;
  // Lot 2.
  demande?: string;
  candidature?: string;
  nouvelle?: string;
  manager?: string;
  priorite?: string;
  charge?: string;
  source?: string;
  etape?: string;
  affichage?: string;
  q?: string;
  /** Accusé de réception affiché après un envoi (envoyee | brouillon). */
  retour?: string;
  /** « 1 » : écran ouvert par la visite guidée, en lecture seule (aucune purge). */
  visite?: string;
};

export const BASE = "/recrutement";

export type OngletSalarie = "accueil" | "offres" | "mes-cooptations" | "suivi-equipe" | "besoin" | "mon-equipe";
export type OngletProduction = "accueil" | "demandes" | "tableau" | "offres" | "candidatures" | "cooptations";

type Valeur = string | number | boolean | null | undefined;
const construire = (p: Record<string, Valeur>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== null && v !== undefined && v !== "" && v !== false) q.set(k, v === true ? "1" : String(v));
  const s = q.toString();
  return s ? `${BASE}?${s}` : BASE;
};

/** Écran salarié. Sans onglet ni offre : catalogue des offres à coopter. */
export const lienSalarie = (
  p: {
    onglet?: OngletSalarie;
    archive?: boolean;
    offre?: number | null;
    coopter?: boolean;
    service?: string | null;
    contrat?: string | null;
    lieu?: string | null;
    demande?: number | null;
    nouvelle?: boolean;
    candidature?: number | null;
    statut?: string | null;
    retour?: string | null;
  } = {},
) =>
  construire({
    onglet: p.onglet && p.onglet !== "offres" ? p.onglet : p.offre ? null : "offres",
    archive: p.archive,
    offre: p.offre,
    coopter: p.coopter,
    service: p.service,
    contrat: p.contrat,
    lieu: p.lieu,
    demande: p.demande,
    nouvelle: p.nouvelle,
    candidature: p.candidature,
    statut: p.statut,
    retour: p.retour,
  });

/** Écran production. Sans onglet précisé : liste des cooptations (Lot 1) ; « accueil » : page d'accueil RH. */
export const lienProduction = (
  p: {
    onglet?: OngletProduction;
    archive?: boolean;
    offre?: number | null;
    cooptation?: number | null;
    statut?: string | null;
    du?: string | null;
    au?: string | null;
    filtre?: string | null;
    demande?: number | null;
    candidature?: number | null;
    nouvelle?: boolean;
    service?: string | null;
    manager?: number | null;
    priorite?: string | null;
    charge?: number | null;
    source?: string | null;
    etape?: string | null;
    affichage?: string | null;
    q?: string | null;
    retour?: string | null;
  } = {},
) =>
  construire({
    vue: "production",
    onglet: p.onglet === "accueil" ? null : (p.onglet ?? "cooptations"),
    archive: p.archive,
    offre: p.offre,
    cooptation: p.cooptation,
    demande: p.demande,
    candidature: p.candidature,
    nouvelle: p.nouvelle,
    statut: p.statut,
    du: p.du,
    au: p.au,
    filtre: p.filtre,
    service: p.service,
    manager: p.manager,
    priorite: p.priorite,
    charge: p.charge,
    source: p.source,
    etape: p.etape,
    affichage: p.affichage,
    q: p.q,
    retour: p.retour,
  });
