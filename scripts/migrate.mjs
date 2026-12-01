// Applique les fichiers SQL de supabase/migrations, chacun dans une transaction.
import { readdirSync, readFileSync } from "node:fs";
import { connecter } from "./db.mjs";

const dossier = "supabase/migrations";
const db = await connecter();
try {
  for (const f of readdirSync(dossier).filter((f) => f.endsWith(".sql")).sort()) {
    await db.query("begin");
    await db.query(readFileSync(`${dossier}/${f}`, "utf8"));
    await db.query("commit");
    console.log("Migration appliquée :", f);
  }
} finally {
  await db.end();
}
