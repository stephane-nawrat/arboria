import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  type ObservationServices,
  submitObservation,
} from "@/server/domain/observations";
import { recognizeOwner } from "@/server/domain/owners";
import {
  IdentificationError,
  type IdentificationResult,
} from "@/server/identification/types";
import { db } from "@/server/repository/db";
import { trees } from "@/server/repository/schema";
import { resetDatabase } from "@/server/repository/test-database";

import { OWNER_COOKIE } from "../../../_shared/owner-cookie";
import { handlePostDecision } from "./post-decision";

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

function buildRequest(visitId: string, body: string, token?: string | null) {
  return new NextRequest(`http://localhost/api/visits/${visitId}/decision`, {
    method: "POST",
    body,
    headers: token ? { cookie: `${OWNER_COOKIE}=${token}` } : {},
  });
}

const answer = (value: string) => JSON.stringify({ answer: value });

describe("POST /api/visits/[id]/decision", () => {
  let photosDir: string;
  let token: string;
  let ownerId: string;

  beforeEach(async () => {
    await resetDatabase();
    photosDir = await mkdtemp(path.join(tmpdir(), "arboria-api-"));
    const owner = await recognizeOwner(null);
    token = owner.newToken!;
    ownerId = owner.ownerId;
  });

  afterEach(async () => {
    await rm(photosDir, { recursive: true, force: true });
  });

  // Une vraie visite de ce propriétaire, passée par le moment de la photo
  async function observe(
    identify: ObservationServices["identify"] = async () => plantnetAnswer,
  ) {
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

  async function readTree(id: string) {
    const [tree] = await db.select().from(trees).where(eq(trees.id, id));
    return tree;
  }

  it("« je ne sais pas » : 201, une fiche ARB- sans espèce", async () => {
    const visitId = await observe();

    const response = await handlePostDecision(
      buildRequest(visitId, answer("unknown"), token),
      visitId,
    );

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.code).toMatch(/^ARB-\d{4,}$/);
    expect((await readTree(body.id)).speciesGbifId).toBeNull();
    expect(response.cookies.get(OWNER_COOKIE)).toBeUndefined(); // jeton déjà connu
  });

  it("« accepted » : 201, la fiche porte l'espèce de l'avis", async () => {
    const visitId = await observe();

    const response = await handlePostDecision(
      buildRequest(visitId, answer("accepted"), token),
      visitId,
    );

    expect(response.status).toBe(201);
    const body = await response.json();
    expect((await readTree(body.id)).speciesGbifId).toBe(PLATANE_GBIF_ID);
  });

  it("le cookie d'un autre : 404, aucune fiche", async () => {
    const visitId = await observe();
    const stranger = await recognizeOwner(null);

    const response = await handlePostDecision(
      buildRequest(visitId, answer("unknown"), stranger.newToken),
      visitId,
    );

    expect(response.status).toBe(404);
    expect(await db.$count(trees)).toBe(0);
  });

  it("sans cookie : 404", async () => {
    const visitId = await observe();

    const response = await handlePostDecision(
      buildRequest(visitId, answer("unknown")),
      visitId,
    );

    expect(response.status).toBe(404);
    expect(await db.$count(trees)).toBe(0);
  });

  it("une deuxième décision : 409, toujours une seule fiche", async () => {
    const visitId = await observe();
    await handlePostDecision(
      buildRequest(visitId, answer("unknown"), token),
      visitId,
    );

    const response = await handlePostDecision(
      buildRequest(visitId, answer("unknown"), token),
      visitId,
    );

    expect(response.status).toBe(409);
    expect(await db.$count(trees)).toBe(1);
  });

  it("« accepted » après une panne de Pl@ntNet : 409", async () => {
    const visitId = await observe(async () => {
      throw new IdentificationError("unavailable", "Pl@ntNet ne répond pas");
    });

    const response = await handlePostDecision(
      buildRequest(visitId, answer("accepted"), token),
      visitId,
    );

    expect(response.status).toBe(409);
    expect(await db.$count(trees)).toBe(0);
  });

  it("demande mal formée : 400 (identifiant, réponse ou JSON)", async () => {
    const visitId = await observe();

    const badId = await handlePostDecision(
      buildRequest("pas-un-uuid", answer("unknown"), token),
      "pas-un-uuid",
    );
    const badAnswer = await handlePostDecision(
      buildRequest(visitId, answer("peut-être"), token),
      visitId,
    );
    const badJson = await handlePostDecision(
      buildRequest(visitId, "{cassé", token),
      visitId,
    );

    expect([badId.status, badAnswer.status, badJson.status]).toEqual([
      400, 400, 400,
    ]);
    expect(await db.$count(trees)).toBe(0);
  });
});
