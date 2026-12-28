"use server";

import { journaliserAction } from "@/core/auth/session";
import { db } from "@/core/db";
import { aujourdhuiParis, idPositif } from "@/core/outils";
import { chiffrementConfigure, salarieConserve } from "@/core/securite";
import type { ChampModifiable } from "./configImportMasse";
import { exigerAccesContrats } from "./contrats";
import { lireSalaries, type Salarie, type Valeur } from "./lectureChamps";
import { lireReferentiels } from "./referentiels";
import { libelleDe } from "./reglesReferentiels";
import { colonnesMatrice } from "./reglesImportMasse";

const SALARIES_MAX = 5000;

/** `colonnes` : champs exportés ; un champ peut remplir plusieurs cellules (`export` de la configuration). */
export type ResultatExport = { ok: true; colonnes: string[]; lignes: Valeur[][] } | { ok: false; erreur: string };

/** Valeur telle qu'elle est écrite dans le fichier : relisible par l'import en masse (libellé de service, e-mail du manager…). */
function valeurExportee(c: ChampModifiable, s: Salarie, services: Parameters<typeof libelleDe>[0], emails: Map<number, string>): Valeur {
  const v = s.actuelles.get(c.id) ?? s.copies.get(c.id) ?? null;
  if (v === null) return null;
  const k = c.controle;
  if (k.type === "liste") return k.choix[String(v)]?.[0] ?? v;
  if (k.type === "referentiel" && k.source === "services") return libelleDe(services, String(v));
  if (k.type === "personne") return emails.get(Number(v)) ?? v;
  return v;
}

/**
 * Date et motif de sortie. La date est celle du contrat ; le motif vient de la sortie enregistrée dans Parcours, vide pour un départ
 * saisi ailleurs. Le terme à venir d'un CDD, d'une alternance ou d'un stage n'est pas une sortie : il reste dans « Date de fin ».
 */
async function lireCellulesSortie(salaries: Salarie[]): Promise<(s: Salarie) => Valeur[]> {
  const { lireMotifsSortie } = await import("@/workflows/sortie-masse");
  const sorties = await lireMotifsSortie(db(), salaries.map((s) => s.id));
  const jour = aujourdhuiParis();
  return (s) => {
    const enregistree = sorties.get(s.id);
    if (enregistree) return [enregistree.fin, enregistree.motif];
    const fin = (s.actuelles.get("sortie") ?? null) as string | null;
    const terme = fin !== null && fin >= jour && ["CDD", "Alternance", "Stage"].includes(s.type_contrat ?? "");
    return [terme ? null : fin, null];
  };
}

/**
 * Salariés sous contrat au moins un jour du mois (« AAAA-MM »), sorties du mois comprises. Les périodes de contrat écartent un ancien
 * salarié revenu, pendant son absence ; sans période (freelance), les dates de la fiche centrale font foi. Dossiers échus exclus.
 */
async function presentsDuMois(mois: string): Promise<number[]> {
  const { rows } = await db().query<{ id: number }>(
    `with m as (select $1::date as debut, ($1::date + interval '1 month - 1 day')::date as fin)
     select c.id_collaborateur as id from public.collaborateurs c, m
      where ${salarieConserve("c")} and (c.date_fin_contrat is null or c.date_fin_contrat >= m.debut)
        and case when exists (select 1 from public.adp_periodes_contrat p where p.id_collaborateur = c.id_collaborateur)
              then exists (select 1 from public.adp_periodes_contrat p
                            where p.id_collaborateur = c.id_collaborateur and p.date_debut <= m.fin and (p.date_fin is null or p.date_fin >= m.debut))
              else c.date_embauche <= m.fin end`,
    [`${mois}-01`],
  );
  return rows.map((r) => r.id);
}

/**
 * Export en masse (service RH et RH_ADMIN) : les champs demandés de `configImportMasse.ts` pour les salariés demandés, triés par nom.
 * Sans matricule : tous les présents de `mois` (« AAAA-MM »), avec leurs données actuelles.
 * Le NIR et l'IBAN y sont en clair : sans trace dans le journal d'audit, rien n'est renvoyé (comme `revelation.ts`).
 */
export async function exporterSalaries(champsDemandes: string[], matricules: number[], mois: string): Promise<ResultatExport> {
  await exigerAccesContrats();
  if (!Array.isArray(champsDemandes) || !Array.isArray(matricules)) return { ok: false, erreur: "Demande invalide." };
  const choisis = [...new Set(matricules.map((m) => (typeof m === "number" ? idPositif(m) : null)).filter((m) => m !== null))];
  // Des matricules tous invalides ne doivent jamais élargir l'export à tout le mois.
  const duMois = matricules.length === 0;
  if (!duMois && choisis.length === 0) return { ok: false, erreur: "Demande invalide." };
  if (duMois && !(typeof mois === "string" && /^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(mois))) return { ok: false, erreur: "Mois invalide : choisissez une année et un mois." };
  const colonnes = colonnesMatrice(new Set(champsDemandes.map(String)));
  const champs = colonnes.filter((c): c is ChampModifiable => !c.required);
  if (champs.length === 0) return { ok: false, erreur: "Cochez au moins une information à exporter." };
  const sensibles = champs.filter((c) => c.sensible);
  if (sensibles.length && !chiffrementConfigure()) {
    return { ok: false, erreur: `${sensibles.map((c) => c.label).join(" et ")} : lecture impossible, le chiffrement n'est pas configuré sur ce serveur (ENCRYPTION_KEY). Décochez ces colonnes.` };
  }

  try {
    const ids = duMois ? await presentsDuMois(mois) : choisis;
    if (ids.length === 0) return { ok: false, erreur: "Aucun salarié présent ce mois-là." };
    if (ids.length > SALARIES_MAX) return { ok: false, erreur: `${SALARIES_MAX} salariés au plus par export.` };
    const lus = await lireSalaries(db(), ids, champs, true);
    const salaries = [...lus.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr") || a.prenom.localeCompare(b.prenom, "fr") || a.id - b.id);
    if (salaries.length === 0) return { ok: false, erreur: "Ces salariés sont introuvables : rechargez la page." };

    const cites = champs.filter((c) => c.controle.type === "personne").flatMap((c) => salaries.map((s) => s.actuelles.get(c.id)).filter((v) => typeof v === "number"));
    const emails = new Map<number, string>();
    if (cites.length) {
      const { rows } = await db().query<{ id: number; email: string }>("select id_collaborateur as id, email from public.collaborateurs where id_collaborateur = any($1::int[])", [cites]);
      for (const r of rows) emails.set(r.id, r.email);
    }
    const { services } = await lireReferentiels();
    const cellulesSortie = champs.some((c) => c.sortie) ? await lireCellulesSortie(salaries) : null;

    if (sensibles.length) {
      const trace = await journaliserAction({
        action: "SENSITIVE_FIELD_REVEAL",
        ressource: { type: "export_masse" },
        metadata: { champs: sensibles.map((c) => c.id), ...(duMois ? { mois } : {}), nombre: salaries.length, matricules: salaries.map((s) => s.id) },
      });
      if (!trace) return { ok: false, erreur: "Journal d'audit indisponible : l'export de l'IBAN et du NIR est refusé." };
    }
    return {
      ok: true,
      colonnes: colonnes.map((c) => c.id),
      lignes: salaries.map((s) => colonnes.flatMap((c) => (c.required ? s.id : c.sortie && cellulesSortie ? cellulesSortie(s) : valeurExportee(c, s, services, emails)))),
    };
  } catch (e) {
    console.error("exporterSalaries", (e as { code?: string })?.code ?? (e as Error)?.name);
    return { ok: false, erreur: "Export impossible : erreur technique, réessayez." };
  }
}
