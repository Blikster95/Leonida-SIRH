"use server";

import { journaliserAction } from "@/core/auth/session";
import { db } from "@/core/db";
import { aujourdhuiParis, idPositif } from "@/core/outils";
import { chiffrementConfigure } from "@/core/securite";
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
 * Export en masse (service RH et RH_ADMIN) : les champs demandés de `configImportMasse.ts` pour les salariés demandés, triés par nom.
 * Le NIR et l'IBAN y sont en clair : sans trace dans le journal d'audit, rien n'est renvoyé (comme `revelation.ts`).
 */
export async function exporterSalaries(champsDemandes: string[], matricules: number[]): Promise<ResultatExport> {
  await exigerAccesContrats();
  if (!Array.isArray(champsDemandes) || !Array.isArray(matricules)) return { ok: false, erreur: "Demande invalide." };
  const ids = [...new Set(matricules.map((m) => (typeof m === "number" ? idPositif(m) : null)).filter((m) => m !== null))];
  if (ids.length === 0) return { ok: false, erreur: "Choisissez au moins un salarié." };
  if (ids.length > SALARIES_MAX) return { ok: false, erreur: `${SALARIES_MAX} salariés au plus par export.` };
  const colonnes = colonnesMatrice(new Set(champsDemandes.map(String)));
  const champs = colonnes.filter((c): c is ChampModifiable => !c.required);
  if (champs.length === 0) return { ok: false, erreur: "Cochez au moins une information à exporter." };
  const sensibles = champs.filter((c) => c.sensible);
  if (sensibles.length && !chiffrementConfigure()) {
    return { ok: false, erreur: `${sensibles.map((c) => c.label).join(" et ")} : lecture impossible, le chiffrement n'est pas configuré sur ce serveur (ENCRYPTION_KEY). Décochez ces colonnes.` };
  }

  try {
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
        metadata: { champs: sensibles.map((c) => c.id), nombre: salaries.length, matricules: salaries.map((s) => s.id) },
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
