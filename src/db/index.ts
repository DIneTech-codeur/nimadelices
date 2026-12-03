import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL est requise (voir .env.example).");
}

// En développement, on réutilise le pool entre deux rechargements à chaud.
const globalForDb = globalThis as typeof globalThis & { __qrCommandePool?: Pool };

export const pool =
  globalForDb.__qrCommandePool ??
  new Pool({
    connectionString: databaseUrl,
    // Neon (Vercel) : connexions serverless → pool court, SSL exigé par l'URL.
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
  });

// Une coupure réseau côté Neon ne doit pas faire tomber le serveur Node :
// l'erreur est journalisée et le pool ouvrira une nouvelle connexion.
pool.on("error", (erreur) => {
  console.error("[db] erreur de connexion PostgreSQL (pool) :", erreur.message);
});

if (process.env.NODE_ENV !== "production") {
  globalForDb.__qrCommandePool = pool;
}

export const db = drizzle(pool, { schema });
