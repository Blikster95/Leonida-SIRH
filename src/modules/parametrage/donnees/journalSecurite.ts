import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { nomPropre } from "@/core/auth/identite";
import { journaliserAction } from "@/core/auth/session";
import { db } from "@/core/db";
import { aujourdhuiParis, neutraliserFormule } from "@/core/outils";
import { LIBELLES_ACTIONS, LIBELLES_SEVERITES, lireJournal, type FiltresJournal, type LigneJournal } from "@/core/securite";
import { exigerSecurite, sessionSecurite } from "./droitsSecurite";

const PAR_PAGE = 25;
/** Au-delà, l'export est refusé plutôt que tronqué sans le dire. */
const MAX_EXPORT = 50_000;

const PARIS = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "medium" });
export const dateParis = (d: Date) => PARIS.format(d);

/** Nom d'un matricule à la date d'un événement. Un matricule purgé peut être réattribué : jamais de nom avant l'embauche. */
export type Nommer = (id: number | string | null, date: Date) => string;

async function nommeur(lignes: LigneJournal[]): Promise<Nommer> {
  const ids = new Set<number>();
  for (const l of lignes) for (const v of [l.acteur, l.effectif, l.idRessource]) if (v !== null && /^\d{1,9}$/.test(String(v))) ids.add(Number(v));
  const { rows } = await db().query<{ id: number; prenom: string; nom: string; embauche: string | null }>(
    `select id_collaborateur as id, prenom, nom, date_embauche::text as embauche
       from public.collaborateurs where id_collaborateur = any($1::int[])`,
    [[...ids]],
  );
  const gens = new Map(rows.map((r) => [r.id, r]));
  return (id, date) => {
    if (id === null) return "Non authentifié";
    const p = gens.get(Number(id));
    return p && (!p.embauche || date.toISOString().slice(0, 10) >= p.embauche) ? `${p.prenom} ${nomPropre(p.nom)}` : `Matricule ${id}`;
  };
}

export async function lirePageJournal(filtres: FiltresJournal, page?: string) {
  const s = await exigerSecurite();
  const r = await lireJournal(s.reel.id, filtres, PAR_PAGE, Number.parseInt(page ?? "1", 10) || 1);
  return { ...r, nommer: await nommeur(r.lignes) };
}

/** Cellule CSV. Navigateur et métadonnées viennent de l'extérieur : un début de formule est neutralisé pour Excel. */
const cellule = (v: string | number | null) => `"${neutraliserFormule(String(v ?? "")).replaceAll('"', '""')}"`;

const ENTETES = ["N°", "Date (Paris)", "Matricule", "Utilisateur réel", "Matricule simulé", "Compte simulé", "Événement", "Code", "Gravité", "Type de ressource", "Ressource", "Détails", "Adresse IP", "Navigateur"];

/**
 * `POST /api/parametrage/journal-audit` : export CSV du journal, avec les filtres de l'écran.
 * Inscrit `EXPORT_AUDIT_CSV` au journal ; sans cette trace, le fichier n'est pas remis.
 */
export async function exporterJournal(request: NextRequest) {
  const refus = (erreur: string, status: number) => NextResponse.json({ erreur }, { status, headers: { "Cache-Control": "no-store" } });
  const s = await sessionSecurite();
  if (!s) return refus("Export réservé aux administrateurs RH.", 403);
  const brut = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const texte = (cle: string) => (typeof brut?.[cle] === "string" ? (brut[cle] as string).slice(0, 100) : "");
  const filtres = { action: texte("action"), utilisateur: texte("utilisateur"), du: texte("du"), au: texte("au") };
  try {
    const { lignes, total } = await lireJournal(s.reel.id, filtres, MAX_EXPORT);
    if (total > MAX_EXPORT) return refus(`Export limité à ${MAX_EXPORT} événements (${total} trouvés) : réduisez la période.`, 400);
    const nommer = await nommeur(lignes);
    const corps = lignes.map((l) => {
      const simule = l.effectif !== l.acteur;
      return [
        l.id, dateParis(l.date), l.acteur, l.action === "RGPD_PURGE" ? "Automatique" : nommer(l.acteur, l.date), simule ? l.effectif : null, simule ? nommer(l.effectif, l.date) : null,
        LIBELLES_ACTIONS[l.action], l.action, LIBELLES_SEVERITES[l.severite], l.typeRessource, l.idRessource, JSON.stringify(l.metadata), l.ip, l.agent,
      ];
    });
    const trace = await journaliserAction({
      action: "EXPORT_AUDIT_CSV",
      ressource: { type: "journal_audit" },
      metadata: { lignes: total, ...Object.fromEntries(Object.entries(filtres).filter(([, v]) => v)) },
    });
    if (!trace) return refus("Journal d'audit indisponible : export annulé.", 503);
    // BOM et point-virgule : ouverture directe dans Excel en français.
    const csv = `\uFEFF${[ENTETES, ...corps].map((l) => l.map(cellule).join(";")).join("\r\n")}\r\n`;
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="journal-audit-${aujourdhuiParis()}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("exporterJournal :", e instanceof Error ? e.message : "erreur inconnue");
    return refus("Export impossible : erreur technique.", 500);
  }
}
