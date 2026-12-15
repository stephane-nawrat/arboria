import "server-only";

import { asc, eq } from "drizzle-orm";

import { db, type Executor } from "./db";
import { species, trees } from "./schema";

/** Nombre total d'arbres dans la base. */
export async function countTrees(): Promise<number> {
  return db.$count(trees);
}

/** Ce qu'on sait d'un arbre au moment de le créer. */
export type NewTree = {
  ownerId: string;
  longitude: number; // x
  latitude: number; // y
  speciesGbifId: number | null; // vide si l'utilisateur ne sait pas
};

/** Un arbre créé : son identifiant technique et son code lisible. */
export type CreatedTree = {
  id: string;
  code: string; // ARB-0042 : fabriqué par la base, on le rend à l'appelant
};

/**
 * Crée un arbre. Le numéro et le code sont attribués par la base (GENERATED ALWAYS) :
 * on ne les envoie pas, on les relit avec returning.
 * L'espèce doit déjà être au catalogue (ensureSpecies).
 */
export async function createTree(
  tree: NewTree,
  executor: Executor = db,
): Promise<CreatedTree> {
  const [created] = await executor
    .insert(trees)
    .values({
      ownerId: tree.ownerId,
      // x = longitude, y = latitude ; PostGIS lui donne le SRID 4326 de la colonne
      location: { x: tree.longitude, y: tree.latitude },
      speciesGbifId: tree.speciesGbifId,
    })
    .returning({ id: trees.id, code: trees.code });

  return created;
}

/** Ce que la fiche publique montre d'un arbre. Jamais le propriétaire. */
export type TreeRecord = {
  code: string;
  longitude: number;
  latitude: number;
  createdAt: Date;
  species: { commonName: string | null; scientificName: string } | null; // null : inconnue
};

/** Lit un arbre par son code (ARB-0001), avec son espèce ; null s'il n'existe pas. */
export async function findTreeByCode(
  code: string,
  executor: Executor = db,
): Promise<TreeRecord | null> {
  const [row] = await executor
    .select({
      code: trees.code,
      location: trees.location,
      createdAt: trees.createdAt,
      commonName: species.commonName,
      scientificName: species.scientificName,
    })
    .from(trees)
    // leftJoin : un arbre sans espèce existe aussi (« je ne sais pas »)
    .leftJoin(species, eq(species.gbifId, trees.speciesGbifId))
    .where(eq(trees.code, code));

  if (!row) return null;
  return {
    code: row.code,
    longitude: row.location.x, // x = longitude
    latitude: row.location.y, // y = latitude
    createdAt: row.createdAt,
    species:
      row.scientificName === null
        ? null
        : { commonName: row.commonName, scientificName: row.scientificName },
  };
}

/**
 * Un point de la carte : le strict nécessaire, car tout ce qui part vers le navigateur est public.
 * Ni propriétaire, ni identifiant technique, ni date.
 */
export type MapTree = {
  code: string;
  longitude: number;
  latitude: number;
  name: string | null; // nom commun, sinon nom scientifique ; null si l'espèce est inconnue
};

/** Tous les arbres de la carte commune, dans l'ordre de leur création. */
export async function listMapTrees(
  executor: Executor = db,
): Promise<MapTree[]> {
  const rows = await executor
    .select({
      code: trees.code,
      location: trees.location,
      commonName: species.commonName,
      scientificName: species.scientificName,
    })
    .from(trees)
    .leftJoin(species, eq(species.gbifId, trees.speciesGbifId))
    .orderBy(asc(trees.number));

  return rows.map((row) => ({
    code: row.code,
    longitude: row.location.x, // x = longitude
    latitude: row.location.y, // y = latitude
    name: row.commonName ?? row.scientificName,
  }));
}
