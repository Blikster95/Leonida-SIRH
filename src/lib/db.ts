import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

const global_ = globalThis as unknown as { pool?: Pool };

/** Pool unique, créé à la première requête (le build n'a pas besoin de la base). */
export function db(): Pool {
  if (!global_.pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL n'est pas définie");
    const pool = new Pool({
      connectionString,
      max: 3,
      connectionTimeoutMillis: 10_000,
      ssl: {
        rejectUnauthorized: true,
        ca: readFileSync(path.join(process.cwd(), "certs", "supabase-ca.crt"), "utf8"),
      },
    });
    // Une connexion inactive coupée par Supabase ne doit pas faire tomber le serveur.
    pool.on("error", (e) => console.error("Connexion PostgreSQL perdue :", e.message));
    global_.pool = pool;
  }
  return global_.pool;
}
