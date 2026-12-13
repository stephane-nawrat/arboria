import {
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { owners } from "./owners";
import { trees } from "./trees";

/** Un groupe d'arbres nommé, personnel (il peut contenir les arbres des autres). */
export const collections = pgTable(
  "collections",
  {
    id: uuid().primaryKey().defaultRandom(),
    ownerId: uuid()
      .notNull()
      .references(() => owners.id, { onDelete: "restrict" }),
    name: text().notNull(),
    description: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("collections_owner_id_idx").on(t.ownerId)],
);

/**
 * Un arbre dans une collection.
 * La paire est la clé : un arbre n'apparaît qu'une fois dans une collection.
 */
export const collectionTrees = pgTable(
  "collection_trees",
  {
    collectionId: uuid()
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
    // Si l'arbre est supprimé, il disparaît des collections
    treeId: uuid()
      .notNull()
      .references(() => trees.id, { onDelete: "cascade" }),
    addedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.collectionId, t.treeId] }),
    // La clé primaire couvre déjà collection_id (en premier)
    index("collection_trees_tree_id_idx").on(t.treeId),
  ],
);
