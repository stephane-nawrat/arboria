import { sql } from "drizzle-orm";
import {
  geometry,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { owners } from "./owners";
import { species } from "./species";

/** Un arbre réel, à un endroit précis : un point sur la carte. */
export const trees = pgTable(
  "trees",
  {
    id: uuid().primaryKey().defaultRandom(),
    // Numéro d'ordre attribué par la base seule : jamais réutilisé, tri correct
    number: integer().generatedAlwaysAsIdentity().notNull().unique(),
    // Code lisible calculé par la base : ARB-0001 (ARB-10000 après 9 999)
    code: text()
      .generatedAlwaysAs(sql`'ARB-' || lpad(number::text, 4, '0')`)
      .notNull()
      .unique(),
    ownerId: uuid()
      .notNull()
      .references(() => owners.id, { onDelete: "restrict" }),
    // Espèce retenue aujourd'hui ; vide tant qu'elle est inconnue
    speciesGbifId: integer().references(() => species.gbifId, {
      onDelete: "restrict",
    }),
    // x = longitude, y = latitude (WGS 84) ; distances : convertir en geography
    // Drizzle 0.45 n'écrit pas le SRID : corriger la migration en geometry(point, 4326)
    location: geometry({ type: "point", mode: "xy", srid: 4326 }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("trees_location_idx").using("gist", t.location),
    index("trees_owner_id_idx").on(t.ownerId),
  ],
);
