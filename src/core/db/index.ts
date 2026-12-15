import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool, type PoolClient } from "pg";

const global_ = globalThis as unknown as { pool?: Pool };

function urlDeConnexion(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL n'est pas définie");
  // L'hôte direct Supabase (db.<ref>.supabase.co) n'existe qu'en IPv6, absent de Vercel.
  if (process.env.VERCEL && /@db\.[a-z0-9]+\.supabase\.co\b/.test(url)) {
    throw new Error(
      "DATABASE_URL pointe vers la connexion directe Supabase, injoignable depuis Vercel : " +
        "utiliser l'URL Transaction Pooler (*.pooler.supabase.com:6543).",
    );
  }
  return url;
}

/**
 * Pool unique, créé à la première requête (le build n'a pas besoin de la base).
 * Compatible Transaction Pooler : aucune requête préparée nommée.
 */
export function db(): Pool {
  if (!global_.pool) {
    const pool = new Pool({
      connectionString: urlDeConnexion(),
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

/**
 * Exécute `travail` dans une transaction : validée si `travail` aboutit, annulée s'il lève une erreur,
 * qui est relancée telle quelle à l'appelant (qui garde sa propre gestion des refus et des messages).
 */
export async function enTransaction<T>(travail: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  try {
    await client.query("begin");
    const r = await travail(client);
    await client.query("commit");
    return r;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
