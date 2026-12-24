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
 * Taille du pool, PAR INSTANCE du serveur (Vercel en ouvre plusieurs), selon le mode du pooler Supabase :
 * - Transaction (6543) : une connexion inactive n'occupe qu'une place cliente (200 au total), pas une connexion de la base ;
 * - Session (5432) ou connexion directe : chaque connexion ouverte en bloque une vraie (15 au total par défaut), donc peu et peu de temps.
 */
const POOL_TRANSACTION = { max: 5, idleTimeoutMillis: 30_000 };
const POOL_SESSION = { max: 3, idleTimeoutMillis: 10_000 };
const reglagesPool = (url: string) => (/:6543(?:[/?]|$)/.test(url) ? POOL_TRANSACTION : POOL_SESSION);

/**
 * Pool unique, créé à la première requête (le build n'a pas besoin de la base).
 * Compatible Transaction Pooler : aucune requête préparée nommée.
 */
export function db(): Pool {
  if (!global_.pool) {
    const url = urlDeConnexion();
    const pool = new Pool({
      connectionString: url,
      ...reglagesPool(url),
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
