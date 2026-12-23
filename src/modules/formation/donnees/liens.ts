/*
 * Adresses internes du module, toutes sous `/formation` (une seule route Next.js, sous-onglets en paramètres) :
 *   /formation[?onglet=catalogue|demandes|propositions|equipe|gestion][&formation=ID][&proposition=ID]
 *             [&vue=formations|propositions|listes][&nouvelle=1][filtres du catalogue…][&retour=…]
 *   Lot 2 : ?onglet=besoins[&vue=mes|equipe|avalider|tous|nouveau][&besoin=ID] ; ?onglet=suivi[&vue=mes|equipe|pilotage] ; ?onglet=budget[&annee=AAAA]
 *   Lot 3 : ?onglet=competences[&vue=mes|tableau|carte|radar|analyses|validations|referentiel][&service][&famille][&competence][&comparer=…]
 */

export type ParamsFormation = {
  onglet?: string;
  formation?: string;
  proposition?: string;
  vue?: string;
  nouvelle?: string;
  retour?: string;
  statut?: string;
  // Filtres du catalogue (F1-04, F1-05).
  q?: string;
  theme?: string;
  certifiante?: string;
  origine?: string;
  modalite?: string;
  duree?: string;
  competence?: string;
  famille?: string;
  ouverte?: string;
  tri?: string;
  affichage?: string;
  liste?: string;
  // Lots 2 et 3
  besoin?: string;
  service?: string;
  annee?: string;
  priorite?: string;
  source?: string;
  attente?: string;
  collaborateur?: string;
  comparer?: string | string[];
  palier?: string;
  min?: string;
  mesure?: string;
  detail?: string;
  familleRadar?: string;
  manager?: string;
  du?: string;
  au?: string;
  /** « 1 » : écran ouvert par la visite guidée, à afficher sans rien enregistrer (ni automatismes, ni filtres mémorisés). */
  visite?: string;
};

export const BASE = "/formation";
export type OngletFormation = "catalogue" | "demandes" | "propositions" | "equipe" | "gestion" | "besoins" | "suivi" | "budget" | "competences";

type Valeur = string | number | boolean | null | undefined;
export const lienFormation = (p: { onglet?: OngletFormation } & Record<string, Valeur> = {}) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) {
    if (k === "onglet" && v === "catalogue") continue;
    if (v !== null && v !== undefined && v !== "" && v !== false) q.set(k, v === true ? "1" : String(v));
  }
  const s = q.toString();
  return s ? `${BASE}?${s}` : BASE;
};
