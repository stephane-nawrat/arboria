import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { eq } from "drizzle-orm";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  IdentificationError,
  type IdentificationResult,
} from "@/server/identification/types";
import { db } from "@/server/repository/db";
import { findOrCreateOwner } from "@/server/repository/owners";
import { trees, visits } from "@/server/repository/schema";
import { resetDatabase } from "@/server/repository/test-database";
import { VisitNotAwaitingDecisionError } from "@/server/repository/visits";

import { decide, NothingToConfirmError, VisitNotFoundError } from "./decisions";
import { type ObservationServices, submitObservation } from "./observations";

const PLATANE_GBIF_ID = 7400250;

const plantnetAnswer: IdentificationResult = {
  source: "plantnet",
  modelVersion: "2025-01-17 (7.3)",
  candidates: [
    {
      gbifId: PLATANE_GBIF_ID,
      scientificName: "Platanus × hispanica",
      commonName: "Platane à feuilles d'Érable",
      genus: "Platanus",
      family: "Platanaceae",
      score: 0.83,
    },
  ],
  raw: {},
};

describe("decide", () => {
  let ownerId: string;
  let photosDir: string;

  beforeEach(async () => {
    await resetDatabase();
    ownerId = await findOrCreateOwner("empreinte-test");
    photosDir = await mkdtemp(path.join(tmpdir(), "arboria-domain-"));
  });

  afterEach(async () => {
    await rm(photosDir, { recursive: true, force: true });
  });

  // Une vraie visite, passée par le moment de la photo avec une doublure de Pl@ntNet
  async function observe(identify: ObservationServices["identify"]) {
    const image = await sharp({
      create: {
        width: 400,
        height: 300,
        channels: 3,
        background: { r: 60, g: 140, b: 60 },
      },
    })
      .jpeg()
      .toBuffer();
    const { visitId } = await submitObservation(
      { ownerId, image, longitude: 5.4697, latitude: 43.4546, gpsAccuracy: 8 },
      { identify, photosDir },
    );
    return visitId;
  }

  async function readVisit(visitId: string) {
    const [visit] = await db
      .select()
      .from(visits)
      .where(eq(visits.id, visitId));
    return visit;
  }

  it("confirmer crée l'arbre avec l'espèce de l'avis, à la position de la visite", async () => {
    const visitId = await observe(async () => plantnetAnswer);

    const tree = await decide({ ownerId, visitId, answer: "accepted" });

    expect(tree.code).toMatch(/^ARB-\d{4,}$/);
    const [saved] = await db.select().from(trees).where(eq(trees.id, tree.id));
    expect(saved.speciesGbifId).toBe(PLATANE_GBIF_ID);
    expect(saved.location).toEqual({ x: 5.4697, y: 43.4546 });
    expect(await readVisit(visitId)).toMatchObject({
      decision: "accepted",
      confirmedSpeciesGbifId: PLATANE_GBIF_ID,
      treeId: tree.id,
    });
  });

  it("« je ne sais pas » crée l'arbre sans espèce", async () => {
    const visitId = await observe(async () => plantnetAnswer);

    const tree = await decide({ ownerId, visitId, answer: "unknown" });

    const [saved] = await db.select().from(trees).where(eq(trees.id, tree.id));
    expect(saved.speciesGbifId).toBeNull();
    expect(await readVisit(visitId)).toMatchObject({
      decision: "unknown",
      confirmedSpeciesGbifId: null,
      treeId: tree.id,
    });
  });

  it("refuse la visite d'un autre, comme une visite introuvable", async () => {
    const visitId = await observe(async () => plantnetAnswer);
    const strangerId = await findOrCreateOwner("empreinte-inconnu");

    await expect(
      decide({ ownerId: strangerId, visitId, answer: "accepted" }),
    ).rejects.toThrow(VisitNotFoundError);

    expect(await db.$count(trees)).toBe(0);
    expect((await readVisit(visitId)).decision).toBeNull();
  });

  it("refuse une seconde décision, et l'arbre en trop est annulé", async () => {
    const visitId = await observe(async () => plantnetAnswer);
    await decide({ ownerId, visitId, answer: "accepted" });

    await expect(
      decide({ ownerId, visitId, answer: "unknown" }),
    ).rejects.toThrow(VisitNotAwaitingDecisionError);

    // L'arbre de la seconde tentative a été créé, puis annulé avec la transaction
    expect(await db.$count(trees)).toBe(1);
    expect((await readVisit(visitId)).decision).toBe("accepted");
  });

  it("refuse de confirmer quand Pl@ntNet était en panne", async () => {
    const visitId = await observe(async () => {
      throw new IdentificationError("unavailable", "Pl@ntNet ne répond pas");
    });

    await expect(
      decide({ ownerId, visitId, answer: "accepted" }),
    ).rejects.toThrow(NothingToConfirmError);

    expect(await db.$count(trees)).toBe(0);
  });
});
