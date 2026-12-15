import "server-only";

import { resolvePlantnetUrl } from "./identification/plantnet-url";

/** Lit une variable d'environnement obligatoire, ou arrête tout avec un message clair. */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} manquante : voir .env.example`);
  return value;
}

export const env = {
  databaseUrl: required("DATABASE_URL"),
  plantnetApiKey: required("PLANTNET_API_KEY"),
  // Facultative : la vraie adresse par défaut ; sinon seulement localhost (faux Pl@ntNet des tests)
  plantnetUrl: resolvePlantnetUrl(process.env.PLANTNET_URL),
  photosDir: required("PHOTOS_DIR"),
};
