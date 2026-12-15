import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { hashOwnerToken } from "@/server/owner/token";
import { db } from "@/server/repository/db";
import { owners } from "@/server/repository/schema";
import { resetDatabase } from "@/server/repository/test-database";

import { recognizeOwner } from "./owners";

// Lit l'empreinte enregistrée pour un propriétaire
async function storedHash(ownerId: string) {
  const [owner] = await db
    .select({ tokenHash: owners.tokenHash })
    .from(owners)
    .where(eq(owners.id, ownerId));
  return owner.tokenHash;
}

describe("recognizeOwner", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("sans jeton : crée un jeton, et seule son empreinte est en base", async () => {
    const { ownerId, newToken } = await recognizeOwner(null);

    expect(newToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const hash = await storedHash(ownerId);
    expect(hash).toBe(hashOwnerToken(newToken!));
    expect(hash).not.toBe(newToken); // le secret lui-même n'est jamais stocké
  });

  it("le même jeton revient : même propriétaire, pas de nouveau jeton", async () => {
    const first = await recognizeOwner(undefined);
    const second = await recognizeOwner(first.newToken);

    expect(second.ownerId).toBe(first.ownerId);
    expect(second.newToken).toBeNull();
    expect(await db.$count(owners)).toBe(1);
  });

  it("jeton abîmé : nouveau jeton et nouveau propriétaire, sans erreur", async () => {
    const known = await recognizeOwner(null);
    const damaged = await recognizeOwner("n'importe quoi");

    expect(damaged.newToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(damaged.ownerId).not.toBe(known.ownerId);
    // Rien n'est enregistré pour la valeur abîmée elle-même
    const [row] = await db
      .select()
      .from(owners)
      .where(eq(owners.tokenHash, hashOwnerToken("n'importe quoi")));
    expect(row).toBeUndefined();
  });
});
