"use server";

import { nomPropre } from "@/core/auth/identite";
import { journaliserAction } from "@/core/auth/session";
import { neutraliserFormule } from "@/core/outils";
import type { ClasseurPret } from "@/workflows/briques-adp";
import type { Chiffre, FormatColonne, Tableau } from "./calculs";
import { utilisateurTableauBord } from "./droits";
import { filtresEnClair, INDICATEURS, versParametres, type Parametres } from "./filtres";
import { lireTableauBord } from "./tableauBord";

export type Rapport = {
  /** Sans extension. */
  nom: string;
  titre: string;
  filtres: [string, string][];
  /** Horodatage de l'export, heure de Paris. */
  date: string;
  auteur: string;
  chiffres: Chiffre[];
  tableaux: Tableau[];
  notes: string[];
};
type Echec = { ok: false; erreur: string };
type FormatExport = "EXCEL" | "CSV" | "PDF";

const HORODATAGE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" });

/**
 * Contenu commun aux trois exports : droits revérifiés, mêmes filtres et même calcul que l'écran, trace au journal d'audit.
 * Un filtre inconnu est refusé et non ignoré (jamais un fichier plus large que demandé) ; sans trace, rien n'est renvoyé.
 */
async function preparer(parametres: Parametres, format: FormatExport): Promise<{ ok: true; rapport: Rapport } | Echec> {
  const u = await utilisateurTableauBord();
  if (!u) return { ok: false, erreur: "Export réservé aux RH et aux directeurs." };
  if (!parametres || typeof parametres !== "object") return { ok: false, erreur: "Demande invalide." };
  try {
    const { filtres, ignores, choix, resultat } = await lireTableauBord(parametres);
    if (ignores.length) return { ok: false, erreur: "Un filtre n'existe plus : rechargez la page." };
    if (resultat.effectif === 0) return { ok: false, erreur: "Aucun salarié pour ces filtres : rien à exporter." };
    const trace = await journaliserAction({
      action: "EXPORT_DASHBOARD",
      ressource: { type: "tableau_bord", id: filtres.indicateur },
      metadata: { format, ...versParametres(filtres) },
    });
    if (!trace) return { ok: false, erreur: "Journal d'audit indisponible : export refusé." };
    return {
      ok: true,
      rapport: {
        nom: `tableau-de-bord-${filtres.indicateur}-${filtres.au}`,
        titre: INDICATEURS[filtres.indicateur].libelle,
        filtres: filtresEnClair(filtres, choix),
        date: HORODATAGE.format(new Date()),
        auteur: `${u.prenom} ${nomPropre(u.nom)}`,
        chiffres: resultat.chiffres,
        tableaux: resultat.tableaux,
        notes: resultat.notes,
      },
    };
  } catch (e) {
    console.error("export du tableau de bord :", (e as { code?: string })?.code ?? (e as Error)?.name);
    return { ok: false, erreur: "Export impossible : erreur technique, réessayez." };
  }
}

const FORMATS: Record<FormatColonne, "nombre" | undefined> = { texte: undefined, entier: undefined, decimal: "nombre", pourcent: "nombre" };

/** Excel : une feuille par tableau de l'écran, puis les chiffres clés. Titre, filtres, date et auteur au-dessus de chaque tableau. */
export async function preparerExcel(parametres: Parametres): Promise<ClasseurPret> {
  const r = await preparer(parametres, "EXCEL");
  if (!r.ok) return r;
  const { rapport: x } = r;
  const intro = [x.titre, ...x.filtres.map(([a, b]) => `${a} : ${b}`), `Exporté le ${x.date} par ${x.auteur}`, ...x.notes, ""];
  return {
    ok: true,
    nomFichier: `${x.nom}.xlsx`,
    feuilles: [
      ...x.tableaux.map((t, i) => ({
        nom: x.tableaux.length > 1 ? `Données ${i + 1}` : "Données",
        intro,
        colonnes: t.colonnes.map((c) => ({ entete: c.libelle, largeur: c.format === "texte" ? 36 : Math.max(14, c.libelle.length + 4), format: FORMATS[c.format] })),
        lignes: t.lignes,
      })),
      {
        nom: "Chiffres clés",
        intro,
        colonnes: [{ entete: "Indicateur", largeur: 36 }, { entete: "Valeur", largeur: 24 }, { entete: "Détail", largeur: 48 }],
        lignes: x.chiffres.map((c) => [c.libelle, c.valeur, c.detail ?? null]),
      },
    ],
  };
}

/** Texte : formule neutralisée, guillemets doublés. Nombre : virgule décimale, lisible par Excel en français. */
const cellule = (v: string | number | null) => (v === null ? "" : typeof v === "number" ? String(v).replace(".", ",") : `"${neutraliserFormule(v).replaceAll('"', '""')}"`);

/** CSV : BOM et « ; », ouverture directe dans Excel en français. */
export async function preparerCsv(parametres: Parametres): Promise<{ ok: true; nomFichier: string; contenu: string } | Echec> {
  const r = await preparer(parametres, "CSV");
  if (!r.ok) return r;
  const { rapport: x } = r;
  const lignes: (string | number | null)[][] = [
    ["Tableau de bord RH", x.titre],
    ...x.filtres,
    ["Exporté le", x.date],
    ["Exporté par", x.auteur],
    ...x.notes.map((n) => ["Note", n]),
    [],
    ["Chiffres clés", "Valeur", "Détail"],
    ...x.chiffres.map((c) => [c.libelle, c.valeur, c.detail ?? null]),
    ...x.tableaux.flatMap((t) => [[], [t.titre], t.colonnes.map((c) => c.libelle), ...t.lignes]),
  ];
  return { ok: true, nomFichier: `${x.nom}.csv`, contenu: `\uFEFF${lignes.map((l) => l.map(cellule).join(";")).join("\r\n")}\r\n` };
}

/** PDF : le contenu est contrôlé et tracé ici, la mise en page se fait dans le navigateur (`composants/pdf.ts`). */
export async function preparerPdf(parametres: Parametres): Promise<{ ok: true; rapport: Rapport } | Echec> {
  return preparer(parametres, "PDF");
}
