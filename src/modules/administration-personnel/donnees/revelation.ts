import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { journaliserAction, utilisateurCourant } from "@/core/auth/session";
import { db } from "@/core/db";
import { idPositif } from "@/core/outils";
import { decryptSensitive, salarieConserve } from "@/core/securite";
import { accesContrats } from "./contrats";
import { CHAMPS_SENSIBLES } from "./reglesDossier";

const repondre = (corps: { valeur: string } | { erreur: string }, status = 200) =>
  NextResponse.json(corps, { status, headers: { "Cache-Control": "no-store" } });

/**
 * `POST /api/administration/donnees-sensibles` : déchiffre le NIR ou l'IBAN d'un salarié (service RH et RH_ADMIN).
 * Seul endroit où ces valeurs sortent en clair ; sans trace `SENSITIVE_FIELD_REVEAL`, rien n'est renvoyé.
 */
export async function revelerDonneeSensible(request: NextRequest) {
  const u = await utilisateurCourant();
  if (!u) return repondre({ erreur: "Authentification requise." }, 401);
  if (!accesContrats(u)) return repondre({ erreur: "Accès refusé." }, 403);

  const corps = (await request.json().catch(() => null)) as { matricule?: unknown; champ?: unknown } | null;
  const id = typeof corps?.matricule === "number" ? idPositif(corps.matricule) : null;
  const champ = CHAMPS_SENSIBLES.find((c) => c === corps?.champ);
  if (!id || !champ) return repondre({ erreur: "Demande invalide." }, 400);

  try {
    const { rows } = await db().query<{ valeur: string | null }>(
      `select d.${champ} as valeur from public.adp_dossiers_personnels d
         join public.collaborateurs c on c.id_collaborateur = d.id_collaborateur and ${salarieConserve("c")}
        where d.id_collaborateur = $1`,
      [id],
    );
    if (!rows[0]?.valeur) return repondre({ erreur: "Aucune valeur enregistrée." }, 404);
    const valeur = decryptSensitive(rows[0].valeur);
    const trace = await journaliserAction({
      action: "SENSITIVE_FIELD_REVEAL",
      ressource: { type: "dossier_personnel", id },
      metadata: { champ },
    });
    if (!trace) return repondre({ erreur: "Journal d'audit indisponible : valeur non affichée." }, 503);
    return repondre({ valeur });
  } catch (e) {
    console.error("revelerDonneeSensible :", e instanceof Error ? e.message : "erreur inconnue");
    return repondre({ erreur: "Valeur illisible : erreur technique." }, 500);
  }
}
