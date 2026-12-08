import "server-only";
import { cache } from "react";
import { db } from "@/core/db";
import { FORMATS_CV, STATUTS_COOPTATION, TYPES_CONTRAT, type ClePrime, type FormatCv, type Parametres, type StatutCooptation } from "./types";

/** Plafond technique : les envois aux actions serveur sont limités à 1 Mo (CV + champs du formulaire). */
export const CV_PLAFOND_KO = 950;

/** Valeurs par défaut sûres, utilisées si une clé manque ou est mal formée en base (voir PARAMETRAGE.md). */
export const PARAMETRES_DEFAUT: Parametres = {
  relations: ["Ancien collègue", "Connaissance", "Relation professionnelle", "Autre"],
  commentaireObligatoire: true,
  cvTailleMaxKo: 900,
  cvFormats: ["PDF"],
  retentionMois: 24,
  perimetreCharge: "GLOBAL",
  informationCoopte:
    "Votre recommandation sera transmise à l’équipe recrutement de Leonida. La personne recommandée doit avoir été informée et avoir accepté que ses coordonnées soient communiquées.",
  definitionsStatuts: {
    RECUE: "La recommandation est arrivée à l’équipe recrutement.",
    ETUDIEE: "La recommandation a été transformée en candidature et est à l’étude.",
    RETENUE: "La personne recommandée est recrutée : le recrutement est clôturé.",
    NON_RETENUE: "La personne recommandée n’est pas retenue pour ce poste : le recrutement est clôturé.",
  },
  primeMontants: { Stage: 500, Alternance: 500, CDD: 500, CDI: 1000, MANAGER: 1500, Freelance: null },
  primeMention:
    "La prime n’est versée qu’après la validation de la période d’essai de la personne recrutée. Tant que la période d’essai n’est pas validée, aucun montant n’est distribué.",
};

/** Montants de prime : un nombre positif ou `null` (pas de prime) pour chaque clé, sinon la valeur par défaut. */
function lireMontants(v: unknown): Record<ClePrime, number | null> {
  const d = PARAMETRES_DEFAUT.primeMontants;
  if (!v || typeof v !== "object") return d;
  const brut = v as Record<string, unknown>;
  const cles = [...TYPES_CONTRAT, "MANAGER"] as ClePrime[];
  return Object.fromEntries(
    cles.map((k) => {
      if (!(k in brut)) return [k, d[k]];
      const n = brut[k];
      return [k, n === null ? null : typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : d[k]];
    }),
  ) as Record<ClePrime, number | null>;
}

const listeTextes = (v: unknown) =>
  Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "string" && x.trim()) ? (v as string[]).map((x) => x.trim()) : null;

/** Paramètres relus en base une fois par requête ; chaque valeur est validée avant usage. */
export const lireParametres = cache(async (): Promise<Parametres> => {
  const { rows } = await db().query<{ cle: string; valeur: unknown }>("select cle, valeur from public.recrutement_parametres");
  const p = Object.fromEntries(rows.map((r) => [r.cle, r.valeur]));
  const d = PARAMETRES_DEFAUT;

  const taille = Number(p.cv_taille_max_ko);
  const formats = (listeTextes(p.cv_formats) ?? []).map((f) => f.toUpperCase()).filter((f): f is FormatCv => (FORMATS_CV as readonly string[]).includes(f));
  const retention = Number(p.retention_mois);
  const statuts = p.statuts && typeof p.statuts === "object" ? (p.statuts as Record<string, unknown>) : {};

  return {
    relations: listeTextes(p.relations) ?? d.relations,
    commentaireObligatoire: typeof p.commentaire_obligatoire === "boolean" ? p.commentaire_obligatoire : d.commentaireObligatoire,
    cvTailleMaxKo: Number.isFinite(taille) && taille > 0 ? Math.min(Math.round(taille), CV_PLAFOND_KO) : d.cvTailleMaxKo,
    cvFormats: formats.length ? formats : d.cvFormats,
    retentionMois: Number.isInteger(retention) && retention > 0 ? retention : d.retentionMois,
    perimetreCharge: p.perimetre_charge === "PORTEFEUILLE" ? "PORTEFEUILLE" : "GLOBAL",
    informationCoopte: typeof p.information_coopte === "string" && p.information_coopte.trim() ? p.information_coopte.trim() : d.informationCoopte,
    definitionsStatuts: Object.fromEntries(
      STATUTS_COOPTATION.map((s) => [s, typeof statuts[s] === "string" && statuts[s] ? (statuts[s] as string) : d.definitionsStatuts[s]]),
    ) as Record<StatutCooptation, string>,
    primeMontants: lireMontants(p.prime_montants),
    primeMention: typeof p.prime_mention === "string" && p.prime_mention.trim() ? p.prime_mention.trim() : d.primeMention,
  };
});
