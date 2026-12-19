import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { enTransaction } from "@/core/db";
import { logSecurityEvent } from "@/core/securite";
import { COOKIE, lireJeton, maintenantS, optionsCookie, resteS, signer, verifier, type EtatJeton, type Jeton } from "./jeton";
import { ACCUEIL, cloreSimulations } from "./session";

/**
 * `POST /api/session/activite` : activité réelle de l'utilisateur (clic, clavier, défilement), signalée par `GardienSession`.
 * Seule façon de prolonger une session : les rafraîchissements automatiques d'une page ne la maintiennent pas ouverte.
 */
export async function signalerActivite(request: NextRequest) {
  const jeton = await verifier(request.cookies.get(COOKIE)?.value);
  if (!jeton) return NextResponse.json({ erreur: "Session expirée" }, { status: 401 });
  const prolonge = { ...jeton, activite: maintenantS() };
  const reponse = NextResponse.json({ reste: resteS(prolonge) }, { headers: { "Cache-Control": "no-store" } });
  reponse.cookies.set(COOKIE, await signer(prolonge), optionsCookie());
  return reponse;
}

/** Journalise une seule fois la fin d'une session, même si plusieurs requêtes l'annoncent en même temps. */
async function cloreSession(j: Jeton, etat: EtatJeton) {
  await enTransaction(async (client) => {
    await client.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [j.session]);
    // Jeton déjà révoqué (déconnexion) : sa session n'a pas expiré.
    const { rows } = await client.query<{ cible: number | null }>(
      `select s.id_cible as cible from public.comptes_acces a
         left join public.securite_simulations s on s.id_session = $3::uuid and s.id_acteur = a.id_collaborateur and s.fin_le is null
        where a.id_collaborateur = $1 and a.version_session = $2
          and not exists (select 1 from public.security_audit_logs l
                           where l.action = 'LOGOUT_IDLE' and l.actor_user_id = $1 and l.resource_id = $3::uuid::text)`,
      [j.id, j.version, j.session],
    );
    if (!rows[0]) return;
    if (etat === "INACTIF") {
      await logSecurityEvent(
        { action: "LOGOUT_IDLE", acteur: j.id, utilisateurEffectif: rows[0].cible ?? undefined, ressource: { type: "session", id: j.session } },
        client,
      );
    }
    await cloreSimulations(client, j.id, j.session, etat === "INACTIF" ? "inactivite" : "duree_maximale");
  });
}

/** `GET /session-expiree` : termine proprement une session expirée. Sans effet sur une session encore valide. */
export async function terminerSessionExpiree(request: NextRequest) {
  const lu = await lireJeton(request.cookies.get(COOKIE)?.value);
  if (lu?.etat === "VALIDE") return NextResponse.redirect(new URL(ACCUEIL, request.url), 303);
  if (lu) {
    await cloreSession(lu.jeton, lu.etat).catch((e: unknown) =>
      console.error("Fin de session non journalisée :", e instanceof Error ? e.message : "erreur inconnue"),
    );
  }
  const motif = lu?.etat === "INACTIF" ? "/?motif=inactivite" : lu ? "/?motif=expiration" : "/";
  const reponse = NextResponse.redirect(new URL(motif, request.url), 303);
  reponse.cookies.delete(COOKIE);
  return reponse;
}
