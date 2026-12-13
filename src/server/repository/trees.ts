import "server-only";

import { db } from "./db";
import { trees } from "./schema";

/** Nombre total d'arbres dans la base. */
export async function countTrees(): Promise<number> {
  return db.$count(trees);
}
