import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  // Nos tests de bout en bout (Conventions : tests/e2e/)
  testDir: "./tests/e2e",
  use: {
    // page.goto("/") ouvrira http://localhost:3000/
    baseURL: "http://localhost:3000",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Démarre l'appli si elle ne tourne pas déjà
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
  },
});
