import { existsSync } from "node:fs";

import { defineConfig } from "drizzle-kit";

// En local, lire .env.local (Node sait le faire depuis la 24, sans dotenv).
// En CI, le fichier n'existe pas : DATABASE_URL vient de l'environnement.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL manquante : voir .env.example");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/repository/schema",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL },
  // camelCase dans le code, snake_case dans la base (Conventions)
  casing: "snake_case",
  // Ignorer les tables créées par PostGIS (spatial_ref_sys…)
  extensionsFilters: ["postgis"],
  // Toujours montrer le SQL et demander confirmation
  verbose: true,
  strict: true,
});
