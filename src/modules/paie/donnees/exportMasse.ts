import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { service } from "@/core/auth/identite";
import { utilisateurCourant } from "@/core/auth/session";
import { neutraliserFormule } from "@/core/outils";
import { clePeriode, libellePeriode, lireChoixMasse, lireMasseSalariale, resoudreFiltres, type Agregat, type FiltresMasse, type MasseSalariale } from "./masseSalariale";
import { libelleMois, MENTION_PEDAGOGIQUE } from "./types";

type Cellule = string | number;
/** Texte : formule neutralisée, guillemets doublés. Nombre : virgule décimale, sans séparateur de milliers, lisible par Excel en français. */
const cellule = (v: Cellule) =>
  typeof v === "number" ? (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ",")) : `"${neutraliserFormule(v).replaceAll('"', '""')}"`;

const ENTETES = ["Effectif", "Bulletins", "Brut total (€)", "Cotisations salariales (€)", "Cotisations patronales (€)", "Net à payer (€)", "Coût employeur (€)", "Brut moyen (€)"];
const montants = (a: Agregat): Cellule[] => [
  a.effectif, a.bulletins, a.brut, a.cotisationsSalariales, a.cotisationsPatronales, a.net, a.coutEmployeur, a.brutMoyen,
];

/** Contenu du fichier : mention, filtres, puis les quatre tableaux de l'écran. BOM et « ; » : ouverture directe dans Excel. */
export function construireCsv(f: FiltresMasse, m: MasseSalariale): string {
  const lignes: Cellule[][] = [
    [MENTION_PEDAGOGIQUE],
    ["Période", libellePeriode(f)],
    ["Service", f.service ? service(f.service).libelle : "Tous"],
    ["Type de contrat", f.contrat ?? "Tous"],
    [],
    ["Total", ...ENTETES],
    [libellePeriode(f), ...montants(m.total)],
    ...(m.ecart
      ? [[`Écart du brut moyen avec ${m.ecart.libelle} (€)`, m.ecart.montant], ...(m.ecart.pct === null ? [] : [["Écart du brut moyen (%)", m.ecart.pct]])]
      : []),
    [],
    ["Service", ...ENTETES, "Part du coût total (%)"],
    ...m.services.map((s) => [service(s.service).libelle, ...montants(s), s.part]),
    [],
    ["Type de contrat", ...ENTETES],
    ...m.contrats.map((c) => [c.contrat, ...montants(c)]),
    [],
    [`Évolution ${f.annee}`, ...ENTETES],
    ...m.evolution.map((e) => [libelleMois(e), ...montants(e)]),
  ];
  return `\uFEFF${lignes.map((l) => l.map(cellule).join(";")).join("\r\n")}\r\n`;
}

const refus = (erreur: string, status: number) => NextResponse.json({ erreur }, { status, headers: { "Cache-Control": "no-store" } });

/** `GET /api/paie/masse-salariale?periode=2026-12&service=IT&contrat=CDI` : export CSV des filtres actifs, RH / Admin seulement. */
export async function exporterMasseSalariale(request: NextRequest) {
  const u = await utilisateurCourant();
  if (!u) return refus("Authentification requise.", 401);
  if (u.role !== "RH_ADMIN") return refus("Export réservé aux administrateurs RH.", 403);
  const q = request.nextUrl.searchParams;
  try {
    const choix = await lireChoixMasse();
    const r = resoudreFiltres({ periode: q.get("periode"), service: q.get("service"), contrat: q.get("contrat") }, choix);
    if (!r) return refus("Aucune période de paie validée.", 404);
    // Jamais un fichier plus large que demandé : un filtre inconnu est refusé, pas ignoré.
    if (r.invalide) return refus("Filtre inconnu : période, service ou type de contrat.", 400);
    return new NextResponse(construireCsv(r.filtres, await lireMasseSalariale(r.filtres, choix.periodes)), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="masse-salariale-${clePeriode(r.filtres)}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    console.error("exporterMasseSalariale :", e instanceof Error ? e.message : "erreur inconnue");
    return refus("Export impossible : erreur technique.", 500);
  }
}
