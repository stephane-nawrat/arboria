import "server-only";

import { sql } from "drizzle-orm";

import { db, type Executor } from "./db";
import { owners } from "./schema";

/**
 * Rend l'identifiant du propriétaire de ce téléphone, et le crée s'il est nouveau.
 * Une seule instruction SQL : deux demandes simultanées ne peuvent pas créer de doublon.
 */
export async function findOrCreateOwner(
  tokenHash: string,
  executor: Executor = db,
): Promise<string> {
  const [owner] = await executor
    .insert(owners)
    .values({ tokenHash })
    // L'empreinte existe déjà (token_hash est unique) : on note juste le passage
    .onConflictDoUpdate({
      target: owners.tokenHash,
      set: { lastSeenAt: sql`now()` },
    })
    .returning({ id: owners.id });

  return owner.id;
}
