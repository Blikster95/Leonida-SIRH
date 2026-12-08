/*
 * Adresses internes du module, toutes sous `/recrutement` (une seule route Next.js, sous-onglets en paramètres) :
 *   écran salarié    : /recrutement[?onglet=mes-cooptations|suivi-equipe][&archive=1][&offre=ID][&coopter=1][&service=…&contrat=…&lieu=…]
 *   écran production : /recrutement?vue=production[&onglet=offres|candidatures][&offre=ID][&cooptation=ID][&archive=1][&statut=…&du=…&au=…&filtre=…]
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
};

export const BASE = "/recrutement";

export type OngletSalarie = "offres" | "mes-cooptations" | "suivi-equipe";
export type OngletProduction = "cooptations" | "offres" | "candidatures";

const construire = (p: Record<string, string | number | null | undefined>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== null && v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `${BASE}?${s}` : BASE;
};

export const lienSalarie = (p: { onglet?: OngletSalarie; archive?: boolean; offre?: number | null; coopter?: boolean; service?: string | null; contrat?: string | null; lieu?: string | null } = {}) =>
  construire({
    onglet: p.onglet && p.onglet !== "offres" ? p.onglet : null,
    archive: p.archive ? 1 : null,
    offre: p.offre,
    coopter: p.coopter ? 1 : null,
    service: p.service,
    contrat: p.contrat,
    lieu: p.lieu,
  });

export const lienProduction = (
  p: { onglet?: OngletProduction; archive?: boolean; offre?: number | null; cooptation?: number | null; statut?: string | null; du?: string | null; au?: string | null; filtre?: string | null } = {},
) =>
  construire({
    vue: "production",
    onglet: p.onglet && p.onglet !== "cooptations" ? p.onglet : null,
    archive: p.archive ? 1 : null,
    offre: p.offre,
    cooptation: p.cooptation,
    statut: p.statut,
    du: p.du,
    au: p.au,
    filtre: p.filtre,
  });
