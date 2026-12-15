import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { defineConfig, devices } from "@playwright/test";

// Le test tourne dans un monde isolé : sa base, son faux Pl@ntNet, son serveur.
// Ton `npm run dev` (port 3000), ta base de développement et ta clé ne sont pas touchés.

// En local, lire .env.local (comme vitest.setup.ts) ; en CI, les variables viennent de ci.yml.
// loadEnvFile ne remplace pas une variable déjà définie.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
// Sans base de test, on s'arrête : jamais de repli sur la base de développement
if (!testDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL manquante : voir .env.example");
}

const APP_PORT = 3100;
const FAKE_PLANTNET_PORT = 3101;
// Le build local peut être lent (Mac Intel) : 3 minutes au lieu d'une par défaut
const STARTUP_TIMEOUT = 180_000;

export default defineConfig({
  // Nos tests de bout en bout (Conventions : tests/e2e/)
  testDir: "./tests/e2e",
  use: {
    // page.goto("/") ouvrira l'appli de test, pas le serveur de dev
    baseURL: `http://localhost:${APP_PORT}`,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Playwright démarre ces serveurs avant les tests et les arrête après.
  // reuseExistingServer: false : jamais un serveur réglé autrement ; un port pris = erreur claire.
  webServer: [
    {
      // Le faux Pl@ntNet (tests/e2e/fake-plantnet.mts), seulement sur cette machine
      command: "node tests/e2e/fake-plantnet.mts",
      url: `http://127.0.0.1:${FAKE_PLANTNET_PORT}/`,
      env: { FAKE_PLANTNET_PORT: String(FAKE_PLANTNET_PORT) },
      reuseExistingServer: false,
    },
    {
      // La version de production : en CI, le build est déjà fait (étape « Build » de ci.yml).
      // next build écrit dans .next, next dev dans .next/dev : les deux cohabitent (doc de next).
      command: process.env.CI
        ? `npm run start -- -p ${APP_PORT}`
        : `npm run build && npm run start -- -p ${APP_PORT}`,
      url: `http://localhost:${APP_PORT}`,
      timeout: STARTUP_TIMEOUT,
      reuseExistingServer: false,
      // Ces valeurs passent avant .env.local (process.env d'abord, doc de next)
      env: {
        DATABASE_URL: testDatabaseUrl, // arboria_test, jamais la base de développement
        PLANTNET_URL: `http://127.0.0.1:${FAKE_PLANTNET_PORT}/v2/identify/all`,
        PLANTNET_API_KEY: "e2e-placeholder", // la vraie clé ne sort pas, même vers le faux
        PHOTOS_DIR: join(tmpdir(), "arboria-e2e-photos"), // jetable, à part de tes photos
      },
    },
  ],
});
