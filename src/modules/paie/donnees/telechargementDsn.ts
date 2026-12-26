import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { journaliserAction, utilisateurCourant } from "@/core/auth/session";
import { db } from "@/core/db";
import { idPositif } from "@/core/outils";
import { construireDsn } from "./dsn";
import { empreinteDe, lireIndividus, type SuiviDsn } from "./lectureDsn";
import { cleMois, type PeriodePaie } from "./types";

const refus = (erreur: string, status: number) => NextResponse.json({ erreur }, { status, headers: { "Cache-Control": "no-store" } });

/** Seule forme acceptée dans l'en-tête de la réponse. Le nom ne sert jamais de chemin : rien n'est lu sur le disque. */
const NOM_FICHIER = /^dsn-essai-\d{4}-\d{2}-(normale|annule-remplace)-\d{2,}\.dsn$/;

/**
 * `GET /api/paie/dsn/<id>` : fichier d'un export généré, RH / Admin seulement. Il est régénéré depuis l'en-tête conservé et
 * les bulletins, puis comparé à l'empreinte d'origine : un fichier différent n'est jamais délivré sous le même nom.
 * `?format=txt` : même contenu et même trace, sous une extension que Windows sait ouvrir.
 */
export async function telechargerDsn(requete: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const u = await utilisateurCourant();
  if (!u) return refus("Authentification requise.", 401);
  if (u.role !== "RH_ADMIN") return refus("Téléchargement réservé aux administrateurs RH.", 403);
  const id = idPositif((await params).id);
  try {
    const { rows } =
      id && id <= 2_147_483_647
        ? await db().query<{ nom: string; genere: boolean; suivi: SuiviDsn; periode: PeriodePaie }>(
            `select e.nom_fichier as nom, e.statut = 'GENERE' as genere, e.controles_json as suivi,
                    json_build_object('id', p.id, 'annee', p.annee, 'mois', p.mois, 'statut', p.statut) as periode
               from public.paie_dsn_exports e
               join public.paie_periodes p on p.id = e.id_periode and p.statut = 'VALIDEE'
              where e.id = $1`,
            [id],
          )
        : { rows: [] };
    const e = rows[0];
    if (!e) return refus("Export DSN introuvable.", 404);
    if (!e.genere || !e.suivi.entete) return refus("Cet export est en erreur : aucun fichier à télécharger.", 409);
    const { contenu } = construireDsn(e.periode, e.suivi.entete, await lireIndividus(e.periode));
    if (empreinteDe(contenu) !== e.suivi.empreinte)
      return refus("Les données d'un salarié ont changé depuis cet export. Générez une nouvelle DSN de type Annule et remplace.", 409);
    const format = requete.nextUrl.searchParams.get("format") === "txt" ? "txt" : "dsn";
    const nom = NOM_FICHIER.test(e.nom) ? e.nom : `dsn-essai-${id}.dsn`;
    // Identités et rémunérations de tous les salariés : pas de fichier sans trace.
    const trace = await journaliserAction({
      action: "PAYROLL_DSN_EXPORTED",
      ressource: { type: "paie_dsn_exports", id: id! },
      metadata: { operation: "TELECHARGEMENT", periode: cleMois(e.periode), type: e.suivi.entete.type, mode: "ESSAI", format },
    });
    if (!trace) return refus("Journal d'audit indisponible : fichier non délivré.", 503);
    return new NextResponse(contenu, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${nom.replace(/\.dsn$/, `.${format}`)}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    console.error("telechargerDsn :", e instanceof Error ? e.message : "erreur inconnue");
    return refus("Téléchargement impossible : erreur technique.", 500);
  }
}
