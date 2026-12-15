import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { NextRequest } from "next/server";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type ObservationServices } from "@/server/domain/observations";
import { recognizeOwner } from "@/server/domain/owners";
import type { IdentificationResult } from "@/server/identification/types";
import { db } from "@/server/repository/db";
import { owners, visits } from "@/server/repository/schema";
import { resetDatabase } from "@/server/repository/test-database";

import { OWNER_COOKIE } from "../_shared/owner-cookie";
import { handlePostObservation } from "./post-observation";

const plantnetAnswer: IdentificationResult = {
  source: "plantnet",
  modelVersion: "2025-01-17 (7.3)",
  candidates: [
    {
      gbifId: 7400250,
      scientificName: "Platanus × hispanica",
      commonName: "Platane à feuilles d'Érable",
      genus: "Platanus",
      family: "Platanaceae",
      score: 0.83,
    },
  ],
  raw: {},
};

// Les champs d'une observation valide ; chaque test en change un
const validFields = {
  longitude: "5.4697",
  latitude: "43.4546",
  gpsAccuracy: "8",
};

async function leafPhoto() {
  const bytes = await sharp({
    create: {
      width: 400,
      height: 300,
      channels: 3,
      background: { r: 60, g: 140, b: 60 },
    },
  })
    .jpeg()
    .toBuffer();
  return new File([new Uint8Array(bytes)], "feuille.jpg", {
    type: "image/jpeg",
  });
}

function buildRequest(
  fields: Record<string, string | File>,
  headers: Record<string, string> = {},
) {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  return new NextRequest("http://localhost/api/observations", {
    method: "POST",
    body,
    headers,
  });
}

describe("POST /api/observations", () => {
  let services: ObservationServices;

  beforeEach(async () => {
    await resetDatabase();
    services = {
      identify: vi.fn<ObservationServices["identify"]>(
        async () => plantnetAnswer,
      ),
      photosDir: await mkdtemp(path.join(tmpdir(), "arboria-api-")),
    };
  });

  afterEach(async () => {
    await rm(services.photosDir, { recursive: true, force: true });
  });

  it("sans cookie : 201, la visite existe, et un cookie est posé", async () => {
    const response = await handlePostObservation(
      buildRequest({ ...validFields, photo: await leafPhoto() }),
      services,
    );

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.opinion.status).toBe("success");
    expect(body.opinion.candidates[0].gbifId).toBe(7400250);
    expect(response.cookies.get(OWNER_COOKIE)?.value).toMatch(
      /^[A-Za-z0-9_-]{43}$/,
    );
    expect(await db.$count(visits)).toBe(1);
  });

  it("avec un cookie valide : même propriétaire, pas de nouveau cookie", async () => {
    const known = await recognizeOwner(null);

    const response = await handlePostObservation(
      buildRequest(
        { ...validFields, photo: await leafPhoto() },
        { cookie: `${OWNER_COOKIE}=${known.newToken}` },
      ),
      services,
    );

    expect(response.status).toBe(201);
    expect(response.cookies.get(OWNER_COOKIE)).toBeUndefined();
    const [visit] = await db.select().from(visits);
    expect(visit.ownerId).toBe(known.ownerId);
  });

  it("photo manquante : 400, rien en base", async () => {
    const response = await handlePostObservation(
      buildRequest(validFields),
      services,
    );

    expect(response.status).toBe(400);
    expect(await db.$count(visits)).toBe(0);
    expect(await db.$count(owners)).toBe(0); // pas de propriétaire pour une demande invalide
  });

  it("longitude vide : 400 (et non une position 0°)", async () => {
    const response = await handlePostObservation(
      buildRequest({ ...validFields, longitude: "", photo: await leafPhoto() }),
      services,
    );

    expect(response.status).toBe(400);
    expect(await db.$count(visits)).toBe(0);
  });

  it("latitude à 91 : 400", async () => {
    const response = await handlePostObservation(
      buildRequest({
        ...validFields,
        latitude: "91",
        photo: await leafPhoto(),
      }),
      services,
    );

    expect(response.status).toBe(400);
  });

  it("taille annoncée trop grande : 413, sans lire le corps", async () => {
    const request = buildRequest(
      { ...validFields, photo: await leafPhoto() },
      { "content-length": "5000000" },
    );
    const readBody = vi.spyOn(request, "formData");

    const response = await handlePostObservation(request, services);

    expect(response.status).toBe(413);
    expect(readBody).not.toHaveBeenCalled();
  });

  it("fichier réel de plus de 1 Mo : 413", async () => {
    const big = new File([new Uint8Array(1_000_001)], "gros.jpg", {
      type: "image/jpeg",
    });

    const response = await handlePostObservation(
      buildRequest({ ...validFields, photo: big }),
      services,
    );

    expect(response.status).toBe(413);
    expect(await db.$count(visits)).toBe(0);
  });

  it("pas une image : 400 avec un message en français, aucun fichier rangé", async () => {
    const fake = new File(["ceci n'est pas une photo"], "faux.jpg", {
      type: "image/jpeg",
    });

    const response = await handlePostObservation(
      buildRequest({ ...validFields, photo: fake }),
      services,
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Le fichier n'est pas une image lisible.",
    });
    expect(await readdir(services.photosDir)).toEqual([]);
    expect(services.identify).not.toHaveBeenCalled();
  });
});
