// Crée les comptes manquants avec le mot de passe commun (MOT_DE_PASSE_COMMUN dans .env.local).
// --reinitialiser : le réapplique aussi aux comptes existants et ferme leurs sessions.
import { randomBytes, scryptSync } from "node:crypto";
import { defautsMotDePasse } from "../src/core/auth/politiqueMotDePasse.ts";
import { connecter } from "./db.mjs";

const db = await connecter();
const motDePasse = process.env.MOT_DE_PASSE_COMMUN;
const reinitialiser = process.argv.includes("--reinitialiser");

// Sel propre à chaque compte : les empreintes diffèrent même si le mot de passe est commun.
function hacher(clair) {
  const sel = randomBytes(16);
  return sel.toString("base64") + ":" + scryptSync(clair, sel, 64).toString("base64");
}

try {
  if (!motDePasse) throw new Error("MOT_DE_PASSE_COMMUN absent de .env.local");
  const defauts = defautsMotDePasse(motDePasse);
  if (defauts.length) throw new Error(`MOT_DE_PASSE_COMMUN refusé par la politique de sécurité. Il manque : ${defauts.join(", ")}.`);
  await db.query("begin");
  const { rows } = await db.query("select id_collaborateur as id from public.collaborateurs order by 1");
  const conflit = reinitialiser
    ? `do update set code_hash = excluded.code_hash, echecs = 0, bloque_jusqua = null,
         version_session = public.comptes_acces.version_session + 1`
    : "do nothing";
  let n = 0;
  for (const { id } of rows) {
    const r = await db.query(
      `insert into public.comptes_acces (id_collaborateur, code_hash) values ($1, $2)
       on conflict (id_collaborateur) ${conflit}`,
      [id, hacher(motDePasse)],
    );
    n += r.rowCount;
  }
  await db.query("commit");
  console.log(n + " compte(s) créé(s) ou mis à jour.");
} catch (e) {
  await db.query("rollback");
  throw e;
} finally {
  await db.end();
}
