import "dotenv/config";
import { defineConfig } from "drizzle-kit";

/**
 * Configuration Drizzle Kit (migrations).
 * `DATABASE_URL` vient du fichier .env (local) ou des variables Vercel/Neon.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:5432/app_db",
  },
  strict: true,
  verbose: true,
});
