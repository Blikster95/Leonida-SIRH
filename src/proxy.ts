import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, verifier } from "@/core/auth/jeton";

/**
 * Premier filtre : sans session signée valide, rien n'est servi hors page de connexion.
 * Les droits par rôle sont vérifiés ensuite, à chaque lecture (couche données de chaque module).
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/") return NextResponse.next();
  if (await verifier(request.cookies.get(COOKIE)?.value)) return NextResponse.next();
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    return NextResponse.json({ erreur: "Authentification requise" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/", request.url), 303);
}

export const config = { matcher: ["/((?!_next/static/|_next/image|icon\.svg$).*)"] };
