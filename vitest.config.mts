import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // L'alias @/ du tsconfig, sans dépendance supplémentaire
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Next remplace server-only par un module vide côté serveur ; Vitest fait pareil
      "server-only": "next/dist/compiled/server-only/empty",
    },
  },
  test: {
    // Seulement nos tests unitaires ; Playwright a son propre dossier
    include: ["src/**/*.test.ts"],
    // Avant les tests : viser la base de test, avec un garde-fou
    setupFiles: ["./vitest.setup.ts"],
    // Un fichier de test à la fois : sinon l'un viderait la base pendant qu'un autre l'utilise
    fileParallelism: false,
  },
});
