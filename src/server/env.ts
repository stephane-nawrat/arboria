import "server-only";

/** Lit une variable d'environnement obligatoire, ou arrête tout avec un message clair. */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} manquante : voir .env.example`);
  return value;
}

export const env = {
  databaseUrl: required("DATABASE_URL"),
  plantnetApiKey: required("PLANTNET_API_KEY"),
  photosDir: required("PHOTOS_DIR"),
};
