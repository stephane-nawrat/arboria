import "server-only";

import { countTrees } from "@/server/repository/trees";

/** Nombre d'arbres de la carte commune. */
export async function getTreeCount(): Promise<number> {
  return countTrees();
}
