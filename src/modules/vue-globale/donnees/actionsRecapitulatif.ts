"use server";

import { nomPropre } from "@/core/auth/identite";
import { journaliserAction } from "@/core/auth/session";
import type { ClasseurPret } from "@/workflows/briques-adp";
import type { CsvPret, PdfPret, Rapport } from "./actionsExports";
import { afficherCellule, type Tableau } from "./calculs";
import { versCsv } from "./csv";
import { lireAccesVueGlobale } from "./droits";
import { lireRecapitulatif, type Recapitulatif } from "./recapitulatif";
import { libelleMois, type ParametresRecapitulatif } from "./selectionRecapitulatif";

type FormatExport = "EXCEL" | "CSV" | "PDF";
type Prete = { ok: true; rapport: Rapport; tableau: Tableau };

const HORODATAGE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" });
const IDENTITE: Tableau["colonnes"] = ["Matricule", "Nom", "Prénom", "Service"].map((libelle) => ({ libelle, format: "texte" }));

/** Export partiel reconnaissable à son nom : il ne doit pas passer pour celui de toute l'entreprise. */
function nomFichier({ equipe, selection: s, services }: Recapitulatif): string {
  const tous = services.every((x) => s.services.includes(x.valeur));
  const suffixe = tous ? "" : s.services.length === 1 ? `-${s.services[0].replace(/[^\w-]/g, "")}` : `-${s.services.length}-services`;
  return `recapitulatif-variables-${s.mois}${equipe === null ? "" : "-mon-equipe"}${suffixe}`;
}

/**
 * Contenu commun aux trois exports : droits revérifiés, mêmes cases et même calcul que l'écran, trace au journal d'audit. Une case
 * inconnue est refusée et non ignorée ; sans trace, rien n'est renvoyé.
 */
async function preparer(p: ParametresRecapitulatif, format: FormatExport): Promise<Prete | { ok: false; erreur: string }> {
  const acces = await lireAccesVueGlobale();
  if (!acces?.recapitulatif) return { ok: false, erreur: "Export réservé au service RH, aux RH / Admin et aux managers d'une équipe." };
  const u = acces.utilisateur;
  if (!p || typeof p !== "object") return { ok: false, erreur: "Demande invalide." };
  try {
    const r = await lireRecapitulatif(p);
    if (r.ignores.length) return { ok: false, erreur: "Un choix n'existe plus : rechargez la page." };
    if (!r.affichees.length) return { ok: false, erreur: "Cochez au moins une colonne à exporter." };
    if (!r.lignes.length) return { ok: false, erreur: "Aucun salarié pour ce choix : rien à exporter." };
    const trace = await journaliserAction({
      action: "EXPORT_MONTHLY_VARIABLES",
      ressource: { type: "recapitulatif_mensuel", id: r.selection.mois },
      metadata: { format, perimetre: r.equipe === null ? "ENTREPRISE" : "EQUIPE", mois: r.selection.mois, services: r.selection.services, colonnes: r.selection.colonnes, salaries: r.lignes.length },
    });
    if (!trace) return { ok: false, erreur: "Journal d'audit indisponible : export refusé." };

    const libelles = new Map(r.services.map((s) => [s.valeur, s.libelle]));
    const mois = libelleMois(r.selection.mois).replace(/^./, (c) => c.toUpperCase());
    const tableau: Tableau = {
      titre: "Détail par salarié",
      colonnes: [...IDENTITE, ...r.affichees.map((c) => ({ libelle: `${c.libelle} (${c.unite})`, format: "mesure" as const }))],
      lignes: [
        ...r.lignes.map((l) => [l.id, l.nom, l.prenom, libelles.get(l.service) ?? l.service, ...l.valeurs]),
        ["Total", null, null, null, ...r.totaux],
      ],
      total: true,
    };
    return {
      ok: true,
      tableau,
      rapport: {
        nom: nomFichier(r),
        titre: `Récapitulatif mensuel des variables - ${mois}`,
        filtres: [
          ["Mois", mois],
          ...(r.equipe === null ? [] : [["Périmètre", `Équipe directe de ${u.prenom} ${nomPropre(u.nom)}`] as [string, string]]),
          ["Services", r.selection.services.length === r.services.length ? "Tous" : r.selection.services.map((s) => libelles.get(s) ?? s).join(", ")],
          ["Colonnes", r.affichees.map((c) => c.libelle).join(", ")],
        ],
        date: HORODATAGE.format(new Date()),
        auteur: `${u.prenom} ${nomPropre(u.nom)}`,
        chiffres: [
          { libelle: "Salariés", valeur: String(r.lignes.length), detail: `dont ${r.avecVariables} avec des variables dans les colonnes choisies` },
          ...r.affichees.map((c, i) => ({ libelle: c.libelle, valeur: `${afficherCellule(r.totaux[i], "mesure")} ${c.unite}`, detail: c.detail })),
        ],
        tableaux: [tableau],
        notes: [
          "Demandes validées uniquement, en jours ouvrés comptés dans le mois. Salariés sous contrat pendant le mois, y compris ceux partis depuis ; hors freelances.",
          ...(r.alerte ? [r.alerte] : []),
        ],
        miseEnPage: { paysage: true, rubrique: "Récapitulatif mensuel des variables", pied: "Leonida - données RH nominatives, usage interne" },
      },
    };
  } catch (e) {
    console.error("export du récapitulatif mensuel :", (e as { code?: string })?.code ?? (e as Error)?.name);
    return { ok: false, erreur: "Export impossible : erreur technique, réessayez." };
  }
}

/** Lettre d'une colonne Excel (0 → A, 26 → AA). */
const lettre = (i: number): string => (i < 26 ? "" : lettre(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));

/** Excel : une feuille, ligne de total en formules. */
export async function preparerExcelRecapitulatif(p: ParametresRecapitulatif): Promise<ClasseurPret> {
  const r = await preparer(p, "EXCEL");
  if (!r.ok) return r;
  const { rapport: x, tableau: t } = r;
  const intro = [x.titre, ...x.filtres.slice(1).map(([a, b]) => `${a} : ${b}`), `Exporté le ${x.date} par ${x.auteur}`, ...x.notes, ""];
  const premiere = intro.length + 2;
  const derniere = premiere + t.lignes.length - 2;
  const largeurs = [12, 22, 18, 22];
  return {
    ok: true,
    nomFichier: `${x.nom}.xlsx`,
    feuilles: [
      {
        nom: "Variables",
        intro,
        colonnes: t.colonnes.map((c, i) => ({ entete: c.libelle, largeur: largeurs[i] ?? Math.max(12, c.libelle.length + 3), format: c.format === "mesure" ? "nombre" : undefined })),
        lignes: t.lignes.map((l, n) =>
          n < t.lignes.length - 1 ? l : l.map((v, i) => (typeof v === "number" ? { formule: `SUM(${lettre(i)}${premiere}:${lettre(i)}${derniere})`, valeur: v } : v)),
        ),
      },
    ],
  };
}

/** CSV : en-tête et une ligne par salarié, sans texte ni total, pour être repris tel quel par un autre logiciel. */
export async function preparerCsvRecapitulatif(p: ParametresRecapitulatif): Promise<CsvPret> {
  const r = await preparer(p, "CSV");
  if (!r.ok) return r;
  return { ok: true, nomFichier: `${r.rapport.nom}.csv`, contenu: versCsv([r.tableau.colonnes.map((c) => c.libelle), ...r.tableau.lignes.slice(0, -1)]) };
}

/** PDF : contrôlé et tracé ici, mis en page dans le navigateur (`composants/pdf.ts`). */
export async function preparerPdfRecapitulatif(p: ParametresRecapitulatif): Promise<PdfPret> {
  const r = await preparer(p, "PDF");
  return r.ok ? { ok: true, rapport: r.rapport } : r;
}
