import "server-only";

import { db, type Executor } from "./db";
import { trees } from "./schema";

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
