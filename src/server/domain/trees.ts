import "server-only";

import { z } from "zod";

import {
  countTrees,
  findTreeByCode,
  listMapTrees,
  type MapTree,
  type TreeRecord,
} from "@/server/repository/trees";

/** Nombre d'arbres de la carte commune. */
export async function getTreeCount(): Promise<number> {
  return countTrees();
}

/** Forme d'un code d'arbre : ARB- suivi d'au moins 4 chiffres (ARB-10000 après 9 999). */
const treeCodeSchema = z.string().regex(/^ARB-\d{4,}$/);

/**
 * La fiche d'un arbre, d'après le code lu dans l'adresse.
 * L'adresse vient de l'extérieur : un code mal formé rend null sans interroger la base.
 */
export async function getTreeByCode(code: string): Promise<TreeRecord | null> {
  const parsed = treeCodeSchema.safeParse(code);
  if (!parsed.success) return null;
  return findTreeByCode(parsed.data);
}

/** Les points de la carte commune. V1 : tous les arbres d'un coup (environ 100 octets chacun). */
export async function getMapTrees(): Promise<MapTree[]> {
  return listMapTrees();
}
