import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "./db";
import { findOrCreateOwner } from "./owners";
import { owners } from "./schema";
import { resetDatabase } from "./test-database";

// Lit la ligne d'un propriétaire, pour vérifier ce que la base a vraiment enregistré
async function readOwner(id: string) {
  const [owner] = await db.select().from(owners).where(eq(owners.id, id));
  return owner;
}

describe("findOrCreateOwner", () => {
  beforeEach(async () => {
    await resetDatabase(); // chaque test part d'une base vide
  });

  it("crée un propriétaire pour une empreinte nouvelle", async () => {
    const id = await findOrCreateOwner("empreinte-a");

    const owner = await readOwner(id);
    expect(owner.tokenHash).toBe("empreinte-a");
  });

  it("même empreinte, même propriétaire", async () => {
    const first = await findOrCreateOwner("empreinte-a");
    const second = await findOrCreateOwner("empreinte-a");

    expect(second).toBe(first);
    expect(await db.$count(owners)).toBe(1);
  });

  it("autre empreinte, autre propriétaire", async () => {
    const a = await findOrCreateOwner("empreinte-a");
    const b = await findOrCreateOwner("empreinte-b");

    expect(b).not.toBe(a);
  });

  it("deux demandes simultanées ne créent pas de doublon", async () => {
    const [a, b] = await Promise.all([
      findOrCreateOwner("empreinte-a"),
      findOrCreateOwner("empreinte-a"),
    ]);

    expect(b).toBe(a);
    expect(await db.$count(owners)).toBe(1);
  });

  it("un nouveau passage met à jour last_seen_at, pas created_at", async () => {
    const id = await findOrCreateOwner("empreinte-a");
    const before = await readOwner(id);

    await new Promise((resolve) => setTimeout(resolve, 20)); // laisser passer le temps
    await findOrCreateOwner("empreinte-a");
    const after = await readOwner(id);

    expect(after.createdAt).toEqual(before.createdAt);
    expect(after.lastSeenAt.getTime()).toBeGreaterThan(
      before.lastSeenAt.getTime(),
    );
  });
});
