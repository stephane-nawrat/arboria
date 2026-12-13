import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * Le propriétaire anonyme d'un téléphone.
 * Le téléphone garde un secret aléatoire ; la base n'en stocke que l'empreinte.
 */
export const owners = pgTable("owners", {
  // Identifiant technique, jamais envoyé au téléphone
  id: uuid().primaryKey().defaultRandom(),
  tokenHash: text().notNull().unique(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  // Mis à jour par l'appli à chaque passage
  lastSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
