import { integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** Le référentiel des espèces, identifiées par leur numéro GBIF. */
export const species = pgTable("species", {
  // Fourni par GBIF, pas généré par la base
  gbifId: integer().primaryKey(),
  scientificName: text().notNull(),
  // Nom commun en français, s'il existe
  commonName: text(),
  genus: text().notNull(),
  family: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
