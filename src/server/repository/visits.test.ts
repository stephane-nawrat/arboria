import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "./db";
import { findOrCreateOwner } from "./owners";
import { visits } from "./schema";
import { resetDatabase } from "./test-database";
import { createVisit } from "./visits";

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
