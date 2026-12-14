// Lu par Vitest avant chaque fichier de test (setupFiles dans vitest.config.mts).
// Rôle : faire travailler les tests sur la base de test, jamais sur celle de développement.
import { existsSync } from "node:fs";

// En local, lire .env.local ; en CI, les variables viennent de ci.yml.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) {
  throw new Error("TEST_DATABASE_URL manquante : voir .env.example");
}

// Garde-fou : une faute de frappe ne doit jamais faire effacer la base de développement.
const dbName = new URL(testUrl).pathname.slice(1);
if (!dbName.endsWith("_test")) {
  throw new Error(
    `Base « ${dbName} » refusée pour les tests : son nom doit finir par _test`,
  );
}

// L'appli lit DATABASE_URL (src/server/env.ts) : pendant les tests, elle vise la base de test.
process.env.DATABASE_URL = testUrl;
