import { beforeEach, describe, expect, it } from "vitest";

import { db } from "./db";
import { findOrCreateOwner } from "./owners";
import { addPhoto } from "./photos";
import { photos, visits } from "./schema";
import { resetDatabase } from "./test-database";
import { createVisit } from "./visits";

// Une panne volontaire, pour faire échouer la transaction après les écritures
class Breakdown extends Error {}

describe("les rayonnages dans une transaction", () => {
  let ownerId: string;

  beforeEach(async () => {
    await resetDatabase();
    ownerId = await findOrCreateOwner("empreinte-test");
  });

  function newVisit(executor: Parameters<typeof createVisit>[1]) {
    return createVisit(
      { ownerId, longitude: 5.4697, latitude: 43.4546, gpsAccuracy: 8 },
      executor,
    );
  }

  it("avec tx, un échec annule toutes les écritures", async () => {
    await expect(
      db.transaction(async (tx) => {
        const visitId = await newVisit(tx);
        await addPhoto(
          {
            visitId,
            organ: "leaf",
            storagePath: "annulee.jpg",
            width: 1067,
            height: 1600,
            sizeBytes: 245_000,
            sha256: "a".repeat(64),
          },
          tx,
        );
        throw new Breakdown();
      }),
    ).rejects.toThrow(Breakdown);

    expect(await db.$count(visits)).toBe(0);
    expect(await db.$count(photos)).toBe(0);
  });

  it("sans tx, l'écriture échappe à la transaction (le piège évité)", async () => {
    await expect(
      db.transaction(async () => {
        await newVisit(undefined); // db par défaut : écrit hors du brouillon
        throw new Breakdown();
      }),
    ).rejects.toThrow(Breakdown);

    // La visite est restée : c'est pourquoi l'archiviste doit passer tx
    expect(await db.$count(visits)).toBe(1);
  });
});
