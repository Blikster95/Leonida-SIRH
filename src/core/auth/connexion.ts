import "server-only";
import { scrypt, timingSafeEqual } from "node:crypto";
import { db } from "@/core/db";
import type { Jeton } from "./jeton";
import { PRESENT, type Role } from "./session";

// Même coût de calcul pour un compte inconnu : la durée ne révèle pas qui existe.
const LEURRE = `${Buffer.alloc(16).toString("base64")}:${Buffer.alloc(64).toString("base64")}`;

async function codeValide(code: string, hash: string) {
  const [sel, attendu] = hash.split(":").map((p) => Buffer.from(p, "base64"));
  const derive = await new Promise<Buffer>((ok, ko) =>
    scrypt(code, sel, 64, (e, cle) => (e ? ko(e) : ok(cle))),
  );
  return attendu.length === derive.length && timingSafeEqual(derive, attendu);
}

/**
 * L'essai est décompté AVANT la vérification, en une seule requête : des envois
 * simultanés ne contournent pas la limite (5 essais, puis 15 minutes de blocage).
 */
export async function authentifier(email: string, motDePasse: string): Promise<Jeton | null> {
  const { rows } = await db().query<{ id: number; code_hash: string; version_session: number }>(
    `update public.comptes_acces a
        set echecs = case when a.bloque_jusqua is null then a.echecs + 1 else 1 end,
            bloque_jusqua = case when a.bloque_jusqua is null and a.echecs + 1 >= 5
                                 then now() + interval '15 minutes' end
       from public.collaborateurs c
      where c.id_collaborateur = a.id_collaborateur
        and lower(c.email) = $1::text
        and (a.bloque_jusqua is null or a.bloque_jusqua <= now())
        and ${PRESENT}
      returning a.id_collaborateur as id, a.code_hash, a.version_session`,
    [email.toLowerCase()],
  );
  const compte = rows[0];
  const ok = await codeValide(motDePasse, compte?.code_hash ?? LEURRE);
  if (!compte || !ok) return null;
  await db().query(
    "update public.comptes_acces set echecs = 0, bloque_jusqua = null where id_collaborateur = $1",
    [compte.id],
  );
  return { id: compte.id, version: compte.version_session };
}

// ATTENTION : connexion sans mot de passe, y compris en RH_ADMIN, pour quiconque atteint le site.
// Réservée au développement : toujours coupée en production (Vercel compris), même si DEMO_LOGIN vaut "true".
export const demoActive = () =>
  process.env.NODE_ENV !== "production" && process.env.DEMO_LOGIN === "true";

const COMPTES_DEMO: Record<Role, number> = { RH_ADMIN: 1012, MANAGER: 1043, COLLABORATEUR: 1044 };
export type CompteDemo = { id: number; email: string; prenom: string; nom: string; role: Role };

export async function listerComptesDemo(): Promise<CompteDemo[]> {
  if (!demoActive()) return [];
  const { rows } = await db().query<CompteDemo>(
    `select id_collaborateur as id, email, prenom, nom, profil_acces as role
       from public.collaborateurs where id_collaborateur = any($1::int[])
      order by array_position($1::int[], id_collaborateur)`,
    [Object.values(COMPTES_DEMO)],
  );
  return rows;
}

export async function authentifierDemo(role: string): Promise<Jeton | null> {
  if (!demoActive() || !Object.hasOwn(COMPTES_DEMO, role)) return null;
  const { rows } = await db().query<Jeton>(
    `select a.id_collaborateur as id, a.version_session as version
       from public.comptes_acces a join public.collaborateurs c using (id_collaborateur)
      where a.id_collaborateur = $1 and c.profil_acces = $2 and ${PRESENT}`,
    [COMPTES_DEMO[role as Role], role],
  );
  return rows[0] ?? null;
}
