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
    // Sur le Mac : le serveur de dev ; dans la CI : la version de production (déjà construite)
    command: process.env.CI ? "npm run start" : "npm run dev",
    url: "http://localhost:3000",
    // Sur le Mac, réutiliser le serveur déjà lancé ; dans la CI, toujours en démarrer un neuf
    reuseExistingServer: !process.env.CI,
  },
});
