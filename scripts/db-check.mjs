// Lecture seule : vérifie la connexion et liste les tables existantes.
import { connecter } from "./db.mjs";

const db = await connecter();
const { rows } = await db.query(
  "select table_name from information_schema.tables where table_schema = 'public'",
);
console.log("Connexion OK. Tables public :", rows.map((r) => r.table_name));
await db.end();
