import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // L'alias @/ du tsconfig, sans dépendance supplémentaire
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // Seulement nos tests unitaires ; Playwright a son propre dossier
    include: ["src/**/*.test.ts"],
  },
});
