import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "./db";
import { species } from "./schema";
import { ensureSpecies, type NewSpecies } from "./species";
import { resetDatabase } from "./test-database";

// Le platane de la fixture Pl@ntNet
const platane: NewSpecies = {
  gbifId: 7400250,
  scientificName: "Platanus × hispanica",
  commonName: "Platane à feuilles d'Érable",
  genus: "Platanus",
  family: "Platanaceae",
};

// Lit la ligne d'une espèce, pour vérifier ce que la base a vraiment enregistré
async function readSpecies(gbifId: number) {
  const [row] = await db
    .select()
    .from(species)
    .where(eq(species.gbifId, gbifId));
  return row;
}

describe("ensureSpecies", () => {
  beforeEach(async () => {
    await resetDatabase(); // chaque test part d'une base vide
  });

  it("ajoute une espèce nouvelle au catalogue", async () => {
    await ensureSpecies(platane);

    expect(await readSpecies(platane.gbifId)).toMatchObject(platane);
  });

  it("même numéro GBIF, une seule ligne", async () => {
    await ensureSpecies(platane);
    await ensureSpecies(platane);

    expect(await db.$count(species)).toBe(1);
  });

  it("la première version gagne : un second appel ne change pas les noms", async () => {
    await ensureSpecies(platane);
    await ensureSpecies({ ...platane, commonName: "Platane commun" });

    const row = await readSpecies(platane.gbifId);
    expect(row.commonName).toBe("Platane à feuilles d'Érable");
  });

  it("deux appels simultanés ne provoquent pas d'erreur", async () => {
    await Promise.all([ensureSpecies(platane), ensureSpecies(platane)]);

    expect(await db.$count(species)).toBe(1);
  });
});
