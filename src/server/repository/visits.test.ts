import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "./db";
import { findOrCreateOwner } from "./owners";
import { visits } from "./schema";
import { ensureSpecies } from "./species";
import { resetDatabase } from "./test-database";
import { createTree } from "./trees";
import {
  createVisit,
  recordDecision,
  VisitNotAwaitingDecisionError,
} from "./visits";

// Un point à Gardanne : x = longitude, y = latitude
const GARDANNE = { longitude: 5.4697, latitude: 43.4546 };

describe("createVisit", () => {
  let ownerId: string;

  beforeEach(async () => {
    await resetDatabase();
    ownerId = await findOrCreateOwner("empreinte-test");
  });

  it("enregistre le point exact, longitude d'abord", async () => {
    const id = await createVisit({ ownerId, ...GARDANNE, gpsAccuracy: 8 });

    const [visit] = await db.select().from(visits).where(eq(visits.id, id));
    expect(visit.location).toEqual({ x: 5.4697, y: 43.4546 });
    expect(visit.gpsAccuracy).toBe(8);
    expect(visit.ownerId).toBe(ownerId);
  });

  it("enregistre le point en SRID 4326 (degrés GPS)", async () => {
    const id = await createVisit({ ownerId, ...GARDANNE, gpsAccuracy: 8 });

    const { rows } = await db.execute<{ srid: number }>(
      sql`select ST_SRID(location) as srid from visits where id = ${id}`,
    );
    expect(rows[0].srid).toBe(4326);
  });

  it("laisse vides l'arbre, la décision et l'espèce", async () => {
    const id = await createVisit({ ownerId, ...GARDANNE, gpsAccuracy: 8 });

    const [visit] = await db.select().from(visits).where(eq(visits.id, id));
    expect(visit.treeId).toBeNull();
    expect(visit.decision).toBeNull();
    expect(visit.confirmedSpeciesGbifId).toBeNull();
    expect(visit.decidedAt).toBeNull();
  });

  it("refuse un propriétaire inexistant", async () => {
    const visit = { ownerId: randomUUID(), ...GARDANNE, gpsAccuracy: 8 };

    // 23503 : code PostgreSQL « le lien pointe vers une ligne qui n'existe pas »
    await expect(createVisit(visit)).rejects.toMatchObject({
      cause: { code: "23503" },
    });
  });

  it("refuse une précision GPS négative", async () => {
    const visit = { ownerId, ...GARDANNE, gpsAccuracy: -1 };

    // 23514 : code PostgreSQL « une règle CHECK n'est pas respectée »
    await expect(createVisit(visit)).rejects.toMatchObject({
      cause: { code: "23514" },
    });
  });
});

describe("recordDecision", () => {
  const PLATANE_GBIF_ID = 7400250;
  let visitId: string;
  let treeId: string;

  // Lit la ligne d'une visite, pour vérifier ce que la base a vraiment enregistré
  async function readVisit() {
    const [visit] = await db
      .select()
      .from(visits)
      .where(eq(visits.id, visitId));
    return visit;
  }

  beforeEach(async () => {
    await resetDatabase();
    const ownerId = await findOrCreateOwner("empreinte-test");
    await ensureSpecies({
      gbifId: PLATANE_GBIF_ID,
      scientificName: "Platanus × hispanica",
      commonName: "Platane à feuilles d'Érable",
      genus: "Platanus",
      family: "Platanaceae",
    });
    visitId = await createVisit({ ownerId, ...GARDANNE, gpsAccuracy: 8 });
    ({ id: treeId } = await createTree({
      ownerId,
      ...GARDANNE,
      speciesGbifId: PLATANE_GBIF_ID,
    }));
  });

  it("une décision acceptée remplit les quatre champs de la visite", async () => {
    await recordDecision(visitId, {
      decision: "accepted",
      confirmedSpeciesGbifId: PLATANE_GBIF_ID,
      treeId,
    });

    const visit = await readVisit();
    expect(visit).toMatchObject({
      decision: "accepted",
      confirmedSpeciesGbifId: PLATANE_GBIF_ID,
      treeId,
    });
    expect(visit.decidedAt).toBeInstanceOf(Date);
  });

  it("« je ne sais pas » laisse l'espèce vide", async () => {
    await recordDecision(visitId, { decision: "unknown", treeId });

    const visit = await readVisit();
    expect(visit.decision).toBe("unknown");
    expect(visit.confirmedSpeciesGbifId).toBeNull();
    expect(visit.treeId).toBe(treeId);
  });

  it("refuse une seconde décision et garde la première", async () => {
    await recordDecision(visitId, {
      decision: "accepted",
      confirmedSpeciesGbifId: PLATANE_GBIF_ID,
      treeId,
    });

    await expect(
      recordDecision(visitId, { decision: "unknown", treeId }),
    ).rejects.toThrow(VisitNotAwaitingDecisionError);

    const visit = await readVisit();
    expect(visit.decision).toBe("accepted");
    expect(visit.confirmedSpeciesGbifId).toBe(PLATANE_GBIF_ID);
  });
});
