import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { utilisateurCourant } from "@/core/auth/session";
import { idPositif } from "@/core/outils";
import { lireBulletin } from "./bulletins";
import { lireEntreprise } from "./lecture";
import { construirePdf, nomFichier } from "./pdf";

const refus = (erreur: string, status: number) => NextResponse.json({ erreur }, { status, headers: { "Cache-Control": "no-store" } });

/**
 * `GET /api/paie/bulletins/<id>` : PDF d'un bulletin. Session, propriétaire et période validée sont vérifiés par
 * `lireBulletin` ; le bulletin d'un autre salarié et un identifiant inconnu donnent la même réponse 404.
 */
export async function telechargerBulletin(_r: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const u = await utilisateurCourant();
  if (!u) return refus("Authentification requise.", 401);
  const id = idPositif((await params).id);
  try {
    const bulletin = id && id <= 2_147_483_647 ? await lireBulletin(u, id) : null;
    if (!bulletin) return refus("Bulletin introuvable.", 404);
    const pdf = await construirePdf(bulletin, await lireEntreprise());
    return new NextResponse(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${nomFichier(bulletin)}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    console.error("telechargerBulletin :", e instanceof Error ? e.message : "erreur inconnue");
    return refus("Téléchargement impossible : erreur technique.", 500);
  }
}
