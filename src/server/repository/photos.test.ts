import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "./db";
import { findOrCreateOwner } from "./owners";
import { addPhoto, type NewPhoto } from "./photos";
import { photos, visits } from "./schema";
import { resetDatabase } from "./test-database";
import { createVisit } from "./visits";

// Une fiche comme celle que rend savePhoto
function photoOf(visitId: string): NewPhoto {
  return {
    visitId,
    organ: "leaf",
    storagePath: `${randomUUID()}.jpg`,
    width: 1067,
    height: 1600,
    sizeBytes: 245_000,
    sha256: "a".repeat(64),
  };
}

describe("addPhoto", () => {
  let visitId: string;

  beforeEach(async () => {
    await resetDatabase();
    const ownerId = await findOrCreateOwner("empreinte-test");
    visitId = await createVisit({
      ownerId,
      longitude: 5.4697,
      latitude: 43.4546,
      gpsAccuracy: 8,
    });
  });

  it("enregistre la fiche telle quelle, rattachée à sa visite", async () => {
    const photo = photoOf(visitId);

    const id = await addPhoto(photo);

    const [saved] = await db.select().from(photos).where(eq(photos.id, id));
    expect(saved).toMatchObject(photo);
  });

  it("refuse une visite inexistante", async () => {
    await expect(addPhoto(photoOf(randomUUID()))).rejects.toMatchObject({
      cause: { code: "23503" }, // lien vers une ligne qui n'existe pas
    });
  });

  it("refuse deux photos avec le même nom de fichier", async () => {
    const photo = photoOf(visitId);
    await addPhoto(photo);

    await expect(addPhoto(photo)).rejects.toMatchObject({
      cause: { code: "23505" }, // doublon interdit (storage_path est unique)
    });
  });

  it("supprimer la visite supprime ses photos en base (pas les fichiers)", async () => {
    await addPhoto(photoOf(visitId));

    await db.delete(visits).where(eq(visits.id, visitId));

    expect(await db.$count(photos)).toBe(0);
  });
});
