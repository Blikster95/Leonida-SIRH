// Applique les fichiers SQL de supabase/migrations, chacun dans une transaction.
// Avec des noms de fichiers (node scripts/migrate.mjs 0048_rgpd.sql) : ceux-là seulement. Nom inconnu : rien n'est appliqué.
import { readdirSync, readFileSync } from "node:fs";
import { connecter } from "./db.mjs";

const dossier = "supabase/migrations";
const tous = readdirSync(dossier).filter((f) => f.endsWith(".sql")).sort();
const demandes = process.argv.slice(2);
const inconnus = demandes.filter((f) => !tous.includes(f));
if (inconnus.length) {
  console.error("Migration introuvable, rien n'a été appliqué :", inconnus.join(", "));
  process.exit(1);
}

const db = await connecter();
try {
  for (const f of demandes.length ? tous.filter((f) => demandes.includes(f)) : tous) {
    await db.query("begin");
    await db.query(readFileSync(`${dossier}/${f}`, "utf8"));
    await db.query("commit");
    console.log("Migration appliquée :", f);
  }
} finally {
  await db.end();
}
