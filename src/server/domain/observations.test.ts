import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { eq } from "drizzle-orm";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  type Candidate,
  IdentificationError,
  type IdentificationResult,
} from "@/server/identification/types";
import { db } from "@/server/repository/db";
import { findOrCreateOwner } from "@/server/repository/owners";
import {
  identifications,
  photos,
  species,
  visits,
} from "@/server/repository/schema";
import { resetDatabase } from "@/server/repository/test-database";
import { InvalidPhotoError } from "@/server/storage/photos";

import { type ObservationServices, submitObservation } from "./observations";

const platane: Candidate = {
  gbifId: 7400250,
  scientificName: "Platanus × hispanica",
  commonName: "Platane à feuilles d'Érable",
  genus: "Platanus",
  family: "Platanaceae",
  score: 0.83,
};
const sycomore: Candidate = {
  gbifId: 3189846,
  scientificName: "Acer pseudoplatanus",
  commonName: "Érable sycomore",
  genus: "Acer",
  family: "Sapindaceae",
  score: 0.04,
};

// La réponse préparée que joue la doublure de Pl@ntNet
const plantnetAnswer: IdentificationResult = {
  source: "plantnet",
  modelVersion: "2025-01-17 (7.3)",
  candidates: [platane, sycomore],
  raw: { bestMatch: "Platanus × hispanica" },
};

// Une photo de téléphone avec un modèle et une position GPS dans les EXIF
async function phonePhoto(): Promise<Uint8Array> {
  return sharp({
    create: {
      width: 800,
      height: 600,
      channels: 3,
      background: { r: 60, g: 140, b: 60 },
    },
  })
    .withExif({
      IFD0: { Make: "TelephoneDeTest" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "43/1 26/1 0/1" },
    })
    .jpeg()
    .toBuffer();
}

describe("submitObservation", () => {
  let ownerId: string;
  let photosDir: string;
  let image: Uint8Array;

  beforeEach(async () => {
    await resetDatabase();
    ownerId = await findOrCreateOwner("empreinte-test");
    // Un dossier jetable par test : on ne touche jamais data/photos
    photosDir = await mkdtemp(path.join(tmpdir(), "arboria-domain-"));
    image = await phonePhoto();
  });

  afterEach(async () => {
    await rm(photosDir, { recursive: true, force: true });
  });

  // Les outils de l'archiviste : une doublure de Pl@ntNet et le dossier jetable
  function services(
    identify: ObservationServices["identify"],
  ): ObservationServices {
    return { identify, photosDir };
  }

  function observation(owner = ownerId) {
    return {
      ownerId: owner,
      image,
      longitude: 5.4697,
      latitude: 43.4546,
      gpsAccuracy: 8,
    };
  }

  it("enregistre la visite, la photo et l'avis, et rend les propositions", async () => {
    const result = await submitObservation(
      observation(),
      services(async () => plantnetAnswer),
    );

    expect(result.opinion).toEqual({
      status: "success",
      candidates: [platane, sycomore],
    });
    const [visit] = await db
      .select()
      .from(visits)
      .where(eq(visits.id, result.visitId));
    expect(visit.ownerId).toBe(ownerId);
    expect(await db.$count(photos, eq(photos.visitId, result.visitId))).toBe(1);
    const [opinion] = await db.select().from(identifications);
    expect(opinion).toMatchObject({
      visitId: result.visitId,
      status: "success",
      topSpeciesGbifId: platane.gbifId,
    });
    // Seule la meilleure espèce entre au catalogue, pas les autres propositions
    expect(await db.select({ gbifId: species.gbifId }).from(species)).toEqual([
      { gbifId: platane.gbifId },
    ]);
  });

  it("envoie à Pl@ntNet la photo nettoyée, pas l'originale", async () => {
    const identify = vi.fn<ObservationServices["identify"]>(
      async () => plantnetAnswer,
    );

    await submitObservation(observation(), services(identify));

    const [[sent]] = identify.mock.calls;
    const sentBytes = Buffer.from(await sent.arrayBuffer());
    const [fileName] = await readdir(photosDir);
    expect(
      sentBytes.equals(await readFile(path.join(photosDir, fileName))),
    ).toBe(true);
    expect(sentBytes.includes("TelephoneDeTest")).toBe(false);
    expect((await sharp(sentBytes).metadata()).exif).toBeUndefined();
  });

  it("Pl@ntNet en panne : l'avis « error » est enregistré et la visite reste", async () => {
    const result = await submitObservation(
      observation(),
      services(async () => {
        throw new IdentificationError("unavailable", "Pl@ntNet ne répond pas");
      }),
    );

    expect(result.opinion).toEqual({ status: "error", kind: "unavailable" });
    expect(await db.$count(visits)).toBe(1);
    const [opinion] = await db.select().from(identifications);
    expect(opinion).toMatchObject({
      status: "error",
      errorMessage: "unavailable: Pl@ntNet ne répond pas", // le type, puis le détail
    });
  });

  it("propriétaire inconnu : rien en base, et aucun fichier orphelin", async () => {
    const identify = vi.fn(async () => plantnetAnswer);

    await expect(
      submitObservation(observation(randomUUID()), services(identify)),
    ).rejects.toMatchObject({ cause: { code: "23503" } });

    expect(await db.$count(visits)).toBe(0);
    expect(await readdir(photosDir)).toEqual([]); // le fichier a été effacé
    expect(identify).not.toHaveBeenCalled();
  });

  it("refuse un fichier qui n'est pas une image, sans rien écrire", async () => {
    const identify = vi.fn(async () => plantnetAnswer);

    await expect(
      submitObservation(
        { ...observation(), image: new TextEncoder().encode("pas une image") },
        services(identify),
      ),
    ).rejects.toThrow(InvalidPhotoError);

    expect(await db.$count(visits)).toBe(0);
    expect(await readdir(photosDir)).toEqual([]);
    expect(identify).not.toHaveBeenCalled();
  });
});
