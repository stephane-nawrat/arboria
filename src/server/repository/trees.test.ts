import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "./db";
import { findOrCreateOwner } from "./owners";
import { trees } from "./schema";
import { ensureSpecies } from "./species";
import { resetDatabase } from "./test-database";
import { createTree, findTreeByCode, listMapTrees } from "./trees";

const PLATANE_GBIF_ID = 7400250;

describe("createTree", () => {
  let ownerId: string;

  beforeEach(async () => {
    await resetDatabase();
    ownerId = await findOrCreateOwner("empreinte-test");
    await ensureSpecies({
      gbifId: PLATANE_GBIF_ID,
      scientificName: "Platanus × hispanica",
      commonName: "Platane à feuilles d'Érable",
      genus: "Platanus",
      family: "Platanaceae",
    });
  });

  function newTree() {
    return createTree({
      ownerId,
      longitude: 5.4697,
      latitude: 43.4546,
      speciesGbifId: PLATANE_GBIF_ID,
    });
  }

  it("reçoit un code ARB- à 4 chiffres, attribué par la base", async () => {
    const tree = await newTree();

    // Le format, pas le numéro : le compteur ne revient pas en arrière (conventions)
    expect(tree.code).toMatch(/^ARB-\d{4,}$/);
  });

  it("deux arbres, deux codes différents", async () => {
    const a = await newTree();
    const b = await newTree();

    expect(b.code).not.toBe(a.code);
  });

  it("refuse un code écrit à la main", async () => {
    // SQL brut : TypeScript ne nous laisse même pas essayer avec Drizzle
    const attempt = db.execute(sql`
      insert into trees (owner_id, location, code)
      values (${ownerId}, ST_SetSRID(ST_MakePoint(5.4697, 43.4546), 4326), 'ARB-9999')
    `);

    // 428C9 : code PostgreSQL « colonne générée, on ne peut pas y écrire »
    await expect(attempt).rejects.toMatchObject({ cause: { code: "428C9" } });
  });

  it("enregistre la position exacte et l'espèce", async () => {
    const { id } = await newTree();

    const [tree] = await db.select().from(trees).where(eq(trees.id, id));
    expect(tree.location).toEqual({ x: 5.4697, y: 43.4546 });
    expect(tree.speciesGbifId).toBe(PLATANE_GBIF_ID);
    expect(tree.ownerId).toBe(ownerId);
  });
});

describe("findTreeByCode", () => {
  let ownerId: string;

  beforeEach(async () => {
    await resetDatabase();
    ownerId = await findOrCreateOwner("empreinte-fiche");
  });

  it("trouve un arbre avec son espèce et sa position", async () => {
    await ensureSpecies({
      gbifId: PLATANE_GBIF_ID,
      scientificName: "Platanus × hispanica",
      commonName: "Platane à feuilles d'Érable",
      genus: "Platanus",
      family: "Platanaceae",
    });
    const { code } = await createTree({
      ownerId,
      longitude: 5.4659,
      latitude: 43.4419,
      speciesGbifId: PLATANE_GBIF_ID,
    });

    const tree = await findTreeByCode(code);

    expect(tree).toMatchObject({
      code,
      longitude: 5.4659,
      latitude: 43.4419,
      species: {
        commonName: "Platane à feuilles d'Érable",
        scientificName: "Platanus × hispanica",
      },
    });
    expect(tree?.createdAt).toBeInstanceOf(Date);
    expect(tree).not.toHaveProperty("ownerId"); // jamais le propriétaire
  });

  it("un arbre sans espèce : species vaut null", async () => {
    const { code } = await createTree({
      ownerId,
      longitude: 5.4,
      latitude: 43.5,
      speciesGbifId: null,
    });

    expect((await findTreeByCode(code))?.species).toBeNull();
  });

  it("un code inconnu rend null", async () => {
    expect(await findTreeByCode("ARB-9999")).toBeNull();
  });
});

describe("listMapTrees", () => {
  let ownerId: string;

  beforeEach(async () => {
    await resetDatabase();
    ownerId = await findOrCreateOwner("empreinte-carte");
  });

  it("une base vide donne une liste vide", async () => {
    expect(await listMapTrees()).toEqual([]);
  });

  it("les arbres, avec le nom de leur espèce (null si inconnue), dans l'ordre des codes", async () => {
    await ensureSpecies({
      gbifId: PLATANE_GBIF_ID,
      scientificName: "Platanus × hispanica",
      commonName: "Platane à feuilles d'Érable",
      genus: "Platanus",
      family: "Platanaceae",
    });
    const first = await createTree({
      ownerId,
      longitude: 5.4659,
      latitude: 43.4419,
      speciesGbifId: PLATANE_GBIF_ID,
    });
    const second = await createTree({
      ownerId,
      longitude: 5.45,
      latitude: 43.53,
      speciesGbifId: null,
    });

    expect(await listMapTrees()).toEqual([
      {
        code: first.code,
        longitude: 5.4659,
        latitude: 43.4419,
        name: "Platane à feuilles d'Érable",
      },
      { code: second.code, longitude: 5.45, latitude: 43.53, name: null },
    ]);
  });

  it("chaque point a exactement quatre champs : rien de plus ne part vers le navigateur", async () => {
    await createTree({
      ownerId,
      longitude: 5.4,
      latitude: 43.5,
      speciesGbifId: null,
    });

    const [point] = await listMapTrees();

    expect(Object.keys(point).sort()).toEqual([
      "code",
      "latitude",
      "longitude",
      "name",
    ]);
  });
});
