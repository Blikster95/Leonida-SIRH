import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/core/db";
import { aujourdhuiParis } from "@/core/outils";
import { apresReponseUneFoisParJour } from "@/core/outils/quotidien";
import { certificatsDisponibles, contratsATerme, deposerCertificat, lireCertificats, retirerCertificats } from "@/workflows/certificat-travail";
import { lireFinsContrat } from "@/workflows/sortie";
import { ouvrePortabilite, type MotifSortie } from "./reglesSortie";
import { sortiesMigrees } from "./sorties";

/*
 * Certificat de travail : déposé à l'enregistrement d'une sortie, et 7 jours avant le terme d'un CDD ou d'une alternance.
 * Le PDF, son contenu et son rangement viennent de l'ADP ; ici : quand, pour quel contrat et avec quel motif.
 * Aucune lecture de session : la tâche quotidienne n'en a pas. Les droits sont vérifiés par les actions qui enregistrent une sortie.
 */

/** Dépôt automatique : nombre de jours avant le terme. */
const AVANT_TERME = 7;
/** Sortie enregistrée dont le certificat manque (échec, import interrompu) : rattrapée jusqu'à 30 jours après le départ. */
const RATTRAPAGE = 30;

type AFaire = { salarie: number; periode: number; fin: string; motif: MotifSortie | null; auteur: number | null };

/** Contrats à certifier : sorties enregistrées, puis termes proches sans sortie enregistrée. */
async function contratsACertifier(salarie: number | null = null): Promise<AFaire[]> {
  const { rows } = await db().query<{ salarie: number; periode: number; motif: MotifSortie; auteur: number | null }>(
    `select id_collaborateur as salarie, id_periode::int as periode, motif, saisie_par as auteur from public.parcours_sorties
      where statut = 'EN_COURS' and id_periode is not null and ($1::int is null or id_collaborateur = $1) order by id desc`,
    [salarie],
  );
  const [fins, termes] = await Promise.all([lireFinsContrat(rows.map((r) => r.periode)), contratsATerme(AVANT_TERME, salarie)]);
  const parPeriode = new Map<number, AFaire>();
  for (const r of rows) {
    const f = fins.get(r.periode);
    if (f?.fin && !f.suivi && !parPeriode.has(f.derniere)) parPeriode.set(f.derniere, { ...r, periode: f.derniere, fin: f.fin });
  }
  for (const t of termes) if (!parPeriode.has(t.periode)) parPeriode.set(t.periode, { ...t, motif: null, auteur: null });
  return [...parPeriode.values()];
}

const deposer = (c: AFaire) => deposerCertificat(c, ouvrePortabilite(c.motif), c.auteur);
const journal = (e: unknown) => (e as { code?: string })?.code ?? (e instanceof Error ? e.name : "erreur inconnue");

/**
 * Après l'enregistrement d'une sortie (ou son annulation, si le terme d'origine est proche) : certificat du salarié, et phrase à ajouter au
 * message. Un échec ne remet pas en cause la sortie : la tâche quotidienne recommence.
 */
export async function certifierSalarie(salarie: number): Promise<string> {
  try {
    if (!(await certificatsDisponibles())) return " Certificat de travail non généré : la base de données n'est pas encore à jour (migration 0066).";
    // La sortie la plus proche de sa fin est la seule en cours : une plus ancienne a déjà son certificat.
    const [contrat] = (await contratsACertifier(salarie)).sort((a, b) => b.fin.localeCompare(a.fin));
    if (!contrat) return "";
    const r = await deposer(contrat);
    if (r.etat === "sans") return "";
    if (r.etat === "refus") return ` Certificat de travail non généré : ${r.erreur}. Un nouvel essai aura lieu chaque jour.`;
    const manque = r.manquantes.length ? ` À compléter, laissé en pointillés : ${r.manquantes.join(", ").toLocaleLowerCase("fr")}.` : "";
    return ` Le certificat de travail est rangé dans « Mon dossier > Mes documents » du salarié.${manque}`;
  } catch (e) {
    console.error("certificat de travail", salarie, journal(e));
    return " Le certificat de travail n'a pas pu être généré : un nouvel essai aura lieu chaque jour.";
  }
}

/** Import en masse : les certificats, l'un après l'autre, une fois les sorties enregistrées. */
export async function certifierSalaries(salaries: number[]): Promise<void> {
  for (const s of salaries) await certifierSalarie(s);
}

export type BilanCertificats = { disponible: boolean; deposes: number[]; retires: number[]; echecs: number[] };

/**
 * Tâche quotidienne, rejouable sans doublon : dépose les certificats qui manquent, refait ceux dont la date a changé et retire ceux d'un contrat
 * prolongé ou renouvelé. `simulation` : dit ce qui serait fait, sans rien écrire. Matricules seuls.
 */
export async function traiterCertificats(simulation = false): Promise<BilanCertificats> {
  const bilan: BilanCertificats = { disponible: false, deposes: [], retires: [], echecs: [] };
  if (!(await sortiesMigrees()) || !(await certificatsDisponibles())) return bilan;
  bilan.disponible = true;
  const [contrats, certificats] = await Promise.all([contratsACertifier(), lireCertificats()]);
  const deja = new Set(certificats.filter((c) => !c.perime).map((c) => c.periode));
  const limite = new Date(Date.parse(aujourdhuiParis()) - RATTRAPAGE * 86_400_000).toISOString().slice(0, 10);
  const manquants = contrats.filter((c) => c.fin >= limite && !deja.has(c.periode));
  // D'abord les retraits : le certificat d'un contrat renouvelé ne doit pas rester si la suite échoue.
  const perimes = certificats.filter((c) => c.perime);
  if (!simulation) await retirerCertificats(perimes.map((c) => c.id));
  bilan.retires = perimes.map((c) => c.salarie);
  for (const c of manquants) {
    try {
      const r = simulation ? { etat: "depose" } : await deposer(c);
      if (r.etat !== "sans") bilan[r.etat === "depose" ? "deposes" : "echecs"].push(c.salarie);
    } catch (e) {
      console.error("certificat de travail", c.salarie, journal(e));
      bilan.echecs.push(c.salarie);
    }
  }
  return bilan;
}

/** Filet de sécurité si la tâche planifiée n'est pas configurée : au plus une fois par jour, après l'affichage de Parcours. */
export const planifierCertificats = () => apresReponseUneFoisParJour("certificats-travail", () => traiterCertificats());

const empreinte = (s: string) => createHash("sha256").update(s).digest();

/**
 * `GET /api/cron/certificats-travail` : tâche planifiée de Vercel (`vercel.json`), qui envoie `Authorization: Bearer <CRON_SECRET>`.
 * `?simulation=1` : liste des matricules concernés, sans rien écrire. Sans `CRON_SECRET` (16 caractères au moins), la route reste fermée.
 */
export async function tacheCertificats(request: NextRequest) {
  const repondre = (corps: object, status = 200) => NextResponse.json(corps, { status, headers: { "Cache-Control": "no-store" } });
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  if (secret.length < 16) return repondre({ erreur: "Tâche non configurée : CRON_SECRET absent ou trop court." }, 503);
  if (!timingSafeEqual(empreinte(request.headers.get("authorization") ?? ""), empreinte(`Bearer ${secret}`))) return repondre({ erreur: "Accès refusé." }, 401);
  const simulation = request.nextUrl.searchParams.get("simulation") === "1";
  try {
    const bilan = await traiterCertificats(simulation);
    if (!bilan.disponible) return repondre({ erreur: "Base de données pas à jour (migrations 0063 et 0066)." }, 409);
    return repondre({ simulation, ...bilan }, bilan.echecs.length ? 500 : 200);
  } catch (e) {
    console.error("tâche certificats de travail", journal(e));
    return repondre({ erreur: "Tâche impossible : erreur technique." }, 500);
  }
}
