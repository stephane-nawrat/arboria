import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "./db";
import {
  addIdentification,
  InvalidIdentificationPhotosError,
  type StoredCandidate,
} from "./identifications";
import { findOrCreateOwner } from "./owners";
import { addPhoto } from "./photos";
import { identificationPhotos, identifications } from "./schema";
import { ensureSpecies } from "./species";
import { resetDatabase } from "./test-database";
import { createVisit } from "./visits";

// La meilleure proposition de la fixture Pl@ntNet, puis une autre, moins sûre
const platane: StoredCandidate = {
  gbifId: 7400250,
  scientificName: "Platanus × hispanica",
  commonName: "Platane à feuilles d'Érable",
  genus: "Platanus",
  family: "Platanaceae",
  score: 0.83,
};
const sycomore: StoredCandidate = {
  gbifId: 3189846,
  scientificName: "Acer pseudoplatanus",
  commonName: "Érable sycomore",
  genus: "Acer",
  family: "Sapindaceae",
  score: 0.04,
};

// Une visite au point de Gardanne
async function newVisit(ownerId: string) {
  return createVisit({
    ownerId,
    longitude: 5.4697,
    latitude: 43.4546,
    gpsAccuracy: 8,
  });
}

// Une photo rattachée à une visite
async function newPhoto(visitId: string) {
  return addPhoto({
    visitId,
    organ: "leaf",
    storagePath: `${randomUUID()}.jpg`,
    width: 1067,
    height: 1600,
    sizeBytes: 245_000,
    sha256: "a".repeat(64),
  });
}

// Lit la ligne d'un avis, pour vérifier ce que la base a vraiment enregistré
async function readIdentification(id: string) {
  const [row] = await db
    .select()
    .from(identifications)
    .where(eq(identifications.id, id));
  return row;
}

describe("addIdentification", () => {
  let ownerId: string;
  let visitId: string;
  let photoId: string;

  beforeEach(async () => {
    await resetDatabase();
    ownerId = await findOrCreateOwner("empreinte-test");
    visitId = await newVisit(ownerId);
    photoId = await newPhoto(visitId);
    await ensureSpecies(platane); // l'espèce doit être au catalogue avant l'avis
  });

  it("enregistre un avis réussi, lié à ses photos ; la meilleure espèce vient de la première proposition", async () => {
    const id = await addIdentification({
      visitId,
      source: "plantnet",
      photoIds: [photoId],
      durationMs: 1200,
      status: "success",
      modelVersion: "2025-01-17 (7.3)",
      candidates: [platane, sycomore],
      rawResponse: { bestMatch: "Platanus × hispanica" },
    });

    const row = await readIdentification(id);
    expect(row).toMatchObject({
      visitId,
      status: "success",
      modelVersion: "2025-01-17 (7.3)",
      topSpeciesGbifId: platane.gbifId,
      candidates: [platane, sycomore],
      errorMessage: null,
    });
    expect(row.topScore).toBeCloseTo(0.83); // real : nombre à virgule, pas exact
    const links = await db.select().from(identificationPhotos);
    expect(links).toEqual([{ identificationId: id, photoId }]);
  });

  it("sans proposition, la meilleure espèce et le score restent vides", async () => {
    const id = await addIdentification({
      visitId,
      source: "plantnet",
      photoIds: [photoId],
      durationMs: 900,
      status: "success",
      modelVersion: "2025-01-17 (7.3)",
      candidates: [],
      rawResponse: { results: [] },
    });

    const row = await readIdentification(id);
    expect(row.topSpeciesGbifId).toBeNull();
    expect(row.topScore).toBeNull();
  });

  it("enregistre un avis en panne avec son message", async () => {
    const id = await addIdentification({
      visitId,
      source: "plantnet",
      photoIds: [photoId],
      durationMs: 15000,
      status: "error",
      errorMessage: "Pl@ntNet ne répond pas",
    });

    expect(await readIdentification(id)).toMatchObject({
      status: "error",
      errorMessage: "Pl@ntNet ne répond pas",
      modelVersion: null,
      candidates: null,
      topSpeciesGbifId: null,
    });
  });

  it("refuse une photo d'une autre visite, et n'écrit rien", async () => {
    const otherVisitId = await newVisit(ownerId);
    const otherPhotoId = await newPhoto(otherVisitId);

    await expect(
      addIdentification({
        visitId,
        source: "plantnet",
        photoIds: [photoId, otherPhotoId],
        durationMs: 1200,
        status: "error",
        errorMessage: "peu importe",
      }),
    ).rejects.toThrow(InvalidIdentificationPhotosError);

    // La transaction a tout annulé : ni avis, ni liens
    expect(await db.$count(identifications)).toBe(0);
    expect(await db.$count(identificationPhotos)).toBe(0);
  });

  it("refuse un avis sans photo", async () => {
    await expect(
      addIdentification({
        visitId,
        source: "plantnet",
        photoIds: [],
        durationMs: 1200,
        status: "error",
        errorMessage: "peu importe",
      }),
    ).rejects.toThrow(InvalidIdentificationPhotosError);
  });

  it("refuse une meilleure espèce absente du catalogue", async () => {
    await expect(
      addIdentification({
        visitId,
        source: "plantnet",
        photoIds: [photoId],
        durationMs: 1200,
        status: "success",
        modelVersion: "2025-01-17 (7.3)",
        candidates: [sycomore], // jamais passé par ensureSpecies
        rawResponse: {},
      }),
    ).rejects.toMatchObject({
      cause: { code: "23503" }, // lien vers une ligne qui n'existe pas
    });
  });
});
