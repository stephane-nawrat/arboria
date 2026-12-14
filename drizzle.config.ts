import { existsSync } from "node:fs";

import { defineConfig } from "drizzle-kit";

// En local, lire .env.local (Node sait le faire depuis la 24, sans dotenv).
// En CI, le fichier n'existe pas : DATABASE_URL vient de l'environnement.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// npm run db:migrate:test vise la base de test (DRIZZLE_TARGET=test)
const variable =
  process.env.DRIZZLE_TARGET === "test" ? "TEST_DATABASE_URL" : "DATABASE_URL";
const url = process.env[variable];
if (!url) {
  throw new Error(`${variable} manquante : voir .env.example`);
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/repository/schema",
  out: "./drizzle",
  dbCredentials: { url },
  // camelCase dans le code, snake_case dans la base (Conventions)
  casing: "snake_case",
  // Ignorer les tables créées par PostGIS (spatial_ref_sys…)
  extensionsFilters: ["postgis"],
  // Toujours montrer le SQL et demander confirmation
  verbose: true,
  strict: true,
});
