import { existsSync, readFileSync } from "node:fs";
import pg from "pg";

process.loadEnvFile(".env.local");

const CA = "certs/supabase-ca.crt";

/** Connexion TLS vérifiée (CA Supabase si présente, sinon autorités système). */
export async function connecter() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL manquante dans .env.local");
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: true, ca: existsSync(CA) ? readFileSync(CA, "utf8") : undefined },
    connectionTimeoutMillis: 15000,
  });
  await client.connect();
  return client;
}
