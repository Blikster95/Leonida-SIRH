import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, lireJeton } from "@/core/auth/jeton";

/**
 * Premier filtre : sans session signée valide, rien n'est servi hors page de connexion.
 * Les droits par rôle sont vérifiés ensuite, à chaque lecture (couche données de chaque module).
 * Session authentique mais expirée : `/session-expiree` la termine (journal d'audit, cookie) puis renvoie à la connexion.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Activation d'un compte : page publique, le lien à usage unique fait foi (`src/core/auth/activation.ts`).
  if (pathname === "/session-expiree" || pathname === "/activation") return NextResponse.next();
  // Tâches planifiées : sans session, elles vérifient elles-mêmes `CRON_SECRET`.
  if (pathname.startsWith("/api/cron/")) return NextResponse.next();
  const lu = await lireJeton(request.cookies.get(COOKIE)?.value);
  if (lu?.etat === "VALIDE") return NextResponse.next();
  if (pathname === "/" && (!lu || request.method !== "GET")) return NextResponse.next();
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return NextResponse.json({ erreur: "Authentification requise" }, { status: 401 });
  }
  return NextResponse.redirect(new URL(lu ? "/session-expiree" : "/", request.url), 303);
}

export const config = { matcher: ["/((?!_next/static/|_next/image|icon\.svg$).*)"] };
