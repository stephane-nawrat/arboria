import "server-only";

import { db, type Executor } from "./db";
import { species } from "./schema";

/**
 * Une espèce à inscrire au catalogue.
 * Type propre à repository/ : il ressemble au Candidate de l'interprète, sans le score,
 * qui ne regarde pas le catalogue.
 */
export type NewSpecies = {
  gbifId: number;
  scientificName: string;
  commonName: string | null;
  genus: string;
  family: string;
};

/**
 * S'assure qu'une espèce est au catalogue : l'ajoute si elle n'y est pas, sinon ne fait rien.
 * La première version gagne : une identification suivante n'écrase pas les noms déjà enregistrés.
 * Une seule instruction (ON CONFLICT DO NOTHING) : pas de course entre deux appels simultanés.
 */
export async function ensureSpecies(
  entry: NewSpecies,
  executor: Executor = db,
): Promise<void> {
  await executor
    .insert(species)
    .values({
      // Champ par champ : on n'avale jamais un champ en trop par accident
      gbifId: entry.gbifId,
      scientificName: entry.scientificName,
      commonName: entry.commonName,
      genus: entry.genus,
      family: entry.family,
    })
    .onConflictDoNothing({ target: species.gbifId });
}
