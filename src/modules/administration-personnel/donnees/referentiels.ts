import "server-only";
import { cache } from "react";
import { SERVICES } from "@/core/auth/identite";
import { db } from "@/core/db";
import { CATEGORIES_DOCUMENT } from "./reglesDocuments";
import { CATEGORIES_TICKET } from "./reglesTickets";
import type { Choix, Referentiels } from "./reglesReferentiels";

/*
 * Lecture des référentiels du Paramétrage (tables param_adp_*, migration 0035), une fois par requête.
 * Tant que la migration n'est pas appliquée, les listes historiques (constantes du module) sont reprises
 * à l'identique, pour que l'ADP reste utilisable pendant un déploiement.
 */

const choix = (o: Record<string, string>): Choix[] => Object.entries(o).map(([code, libelle]) => ({ code, libelle, actif: true }));

/** Listes d'avant la migration 0035 (mêmes codes que les données existantes). */
const HISTORIQUE: Referentiels = {
  services: Object.entries(SERVICES).map(([code, s]) => ({ code, libelle: s.libelle, actif: true })),
  sites: [],
  documents: Object.entries(CATEGORIES_DOCUMENT).map(([code, libelle]) => ({
    code,
    libelle,
    actif: true,
    obligatoire: ["IDENTITE", "RIB", "SECURITE_SOCIALE", "DOMICILE"].includes(code),
  })),
  tickets: choix(CATEGORIES_TICKET),
  mutuelle: [
    { code: "STANDARD", libelle: "Standard", actif: true, avec_option: false, avec_famille: false },
    { code: "STANDARD_OPTION", libelle: "Standard avec option", actif: true, avec_option: true, avec_famille: false },
    { code: "STANDARD_FAMILLE", libelle: "Standard avec famille", actif: true, avec_option: false, avec_famille: true },
    { code: "STANDARD_OPTION_FAMILLE", libelle: "Standard avec option et famille", actif: true, avec_option: true, avec_famille: true },
  ],
  prevoyance: choix({ STANDARD: "Standard", AVANCE: "Avancé" }),
  motifsDispense: choix({ AUTRE_COUVERTURE: "Autre couverture", TEMPS_PARTIEL: "Temps partiel", SUSPENDU: "Suspendu" }),
};

/** Vrai si la migration 0035 est appliquée (référentiels et colonne `actif` des postes présents). */
export const referentielsMigres = cache(async (): Promise<boolean> => {
  const { rows } = await db().query<{ ok: boolean }>("select to_regclass('public.param_adp_motifs_protection') is not null as ok");
  return Boolean(rows[0]?.ok);
});

/** Tous les éléments (actifs et inactifs, pour les libellés), dans l'ordre du paramétrage. */
export const lireReferentiels = cache(async (): Promise<Referentiels> => {
  if (!(await referentielsMigres())) return HISTORIQUE;
  const q = async <T,>(sql: string) => (await db().query<T & object>(sql)).rows as T[];
  const [services, sites, documents, tickets, mutuelle, prevoyance, motifsDispense] = await Promise.all([
    q<Choix>("select code, libelle, actif from public.param_adp_services order by ordre, libelle"),
    q<Referentiels["sites"][number]>("select libelle, adresse, actif from public.param_adp_sites order by libelle"),
    q<Referentiels["documents"][number]>("select code, libelle, actif, obligatoire from public.param_adp_types_documents order by ordre, libelle"),
    q<Choix>("select code, libelle, actif from public.param_adp_categories_tickets order by ordre, libelle"),
    q<Referentiels["mutuelle"][number]>(
      "select code, libelle, actif, avec_option, avec_famille from public.param_adp_regimes_mutuelle order by ordre, libelle",
    ),
    q<Choix>("select code, libelle, actif from public.param_adp_regimes_prevoyance order by ordre, libelle"),
    q<Choix>("select code, libelle, actif from public.param_adp_motifs_protection where type = 'DISPENSE' order by ordre, libelle"),
  ]);
  return { services, sites, documents, tickets, mutuelle, prevoyance, motifsDispense };
});
