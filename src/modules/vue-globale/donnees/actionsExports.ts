"use server";

import { nomPropre } from "@/core/auth/identite";
import { journaliserAction } from "@/core/auth/session";
import type { ClasseurPret } from "@/workflows/briques-adp";
import type { Chiffre, Resultat, Tableau } from "./calculs";
import { feuillesExcel } from "./classeur";
import { versCsv } from "./csv";
import { lireAccesVueGlobale } from "./droits";
import { filtresEnClair, INDICATEURS, versParametres, type Graphique, type Parametres } from "./filtres";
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
  /** PDF : par défaut, portrait et mentions du tableau de bord. */
  miseEnPage?: { paysage: boolean; /** À droite du bandeau. */ rubrique: string; pied: string };
};
export type CsvPret = { ok: true; nomFichier: string; contenu: string } | Echec;
export type PdfPret = { ok: true; rapport: Rapport } | Echec;
type Echec = { ok: false; erreur: string };
type FormatExport = "EXCEL" | "CSV" | "PDF";

const HORODATAGE = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" });

/**
 * Contenu commun aux trois exports : droits revérifiés, mêmes filtres et même calcul que l'écran, trace au journal d'audit.
 * Un filtre inconnu est refusé et non ignoré (jamais un fichier plus large que demandé) ; sans trace, rien n'est renvoyé.
 */
async function preparer(parametres: Parametres, format: FormatExport): Promise<{ ok: true; rapport: Rapport; resultat: Resultat; graphique: Graphique } | Echec> {
  const acces = await lireAccesVueGlobale();
  if (!acces?.tableau) return { ok: false, erreur: "Export réservé aux RH, aux directeurs et aux managers d'une équipe." };
  const u = acces.utilisateur;
  if (!parametres || typeof parametres !== "object") return { ok: false, erreur: "Demande invalide." };
  try {
    const { equipe, filtres, ignores, choix, resultat } = await lireTableauBord(parametres);
    if (ignores.length) return { ok: false, erreur: "Un filtre n'existe plus : rechargez la page." };
    if (resultat.vide) return { ok: false, erreur: `${resultat.vide} : rien à exporter.` };
    const trace = await journaliserAction({
      action: "EXPORT_DASHBOARD",
      ressource: { type: "tableau_bord", id: filtres.indicateur },
      metadata: { format, perimetre: equipe === null ? "ENTREPRISE" : "EQUIPE", ...versParametres(filtres) },
    });
    if (!trace) return { ok: false, erreur: "Journal d'audit indisponible : export refusé." };
    return {
      ok: true,
      rapport: {
        nom: `tableau-de-bord-${filtres.indicateur}-${filtres.au}${equipe === null ? "" : "-mon-equipe"}`,
        titre: INDICATEURS[filtres.indicateur].libelle,
        filtres: [...(equipe === null ? [] : [["Périmètre", `Équipe directe de ${u.prenom} ${nomPropre(u.nom)}`] as [string, string]]), ...filtresEnClair(filtres, choix)],
        date: HORODATAGE.format(new Date()),
        auteur: `${u.prenom} ${nomPropre(u.nom)}`,
        chiffres: resultat.chiffres,
        tableaux: resultat.tableaux,
        notes: resultat.notes,
      },
      resultat,
      graphique: filtres.graphique,
    };
  } catch (e) {
    console.error("export du tableau de bord :", (e as { code?: string })?.code ?? (e as Error)?.name);
    return { ok: false, erreur: "Export impossible : erreur technique, réessayez." };
  }
}

/** Excel : tableaux de l'écran et graphique natif lié à leurs cellules, puis chiffres clés (`classeur.ts`). */
export async function preparerExcel(parametres: Parametres): Promise<ClasseurPret> {
  const r = await preparer(parametres, "EXCEL");
  if (!r.ok) return r;
  return { ok: true, nomFichier: `${r.rapport.nom}.xlsx`, feuilles: feuillesExcel(r.rapport, r.resultat, r.graphique) };
}

/** CSV : BOM et « ; », ouverture directe dans Excel en français. */
export async function preparerCsv(parametres: Parametres): Promise<CsvPret> {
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
  return { ok: true, nomFichier: `${x.nom}.csv`, contenu: versCsv(lignes) };
}

/** PDF : le contenu est contrôlé et tracé ici, la mise en page se fait dans le navigateur (`composants/pdf.ts`). */
export async function preparerPdf(parametres: Parametres): Promise<PdfPret> {
  const r = await preparer(parametres, "PDF");
  return r.ok ? { ok: true, rapport: r.rapport } : r;
}
