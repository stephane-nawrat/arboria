import { z } from "zod";

import {
  type Candidate,
  IdentificationError,
  type IdentificationResult,
} from "./types";

// 1. La forme attendue de la réponse de Pl@ntNet.
// On ne décrit que les champs dont on se sert ; zod ignore les autres.
// Source : https://my.plantnet.org/doc/api/identify (vérifié le 2026-12-14)
const taxonSchema = z.object({ scientificNameWithoutAuthor: z.string() });

const plantnetResponseSchema = z.object({
  version: z.string(),
  results: z.array(
    z.object({
      score: z.number(),
      species: z.object({
        scientificNameWithoutAuthor: z.string(),
        commonNames: z.array(z.string()).optional(), // parfois absent
        genus: taxonSchema,
        family: taxonSchema,
      }),
      gbif: z.object({ id: z.string() }).optional(), // parfois absent
    }),
  ),
});

/** Nombre de propositions gardées : une en grand, deux en réserve. */
const MAX_CANDIDATES = 3;

/**
 * 2. Traduit la réponse brute de Pl@ntNet dans le format commun d'arboria.
 * `raw` est `unknown` : on ne fait pas confiance à ce qui vient de l'extérieur.
 */
export function translatePlantnet(raw: unknown): IdentificationResult {
  // On vérifie la forme ; si elle ne colle pas, on s'arrête avec une erreur claire.
  const parsed = plantnetResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new IdentificationError(
      "invalid_response",
      "Réponse de Pl@ntNet inattendue",
    );
  }

  const candidates: Candidate[] = [];
  for (const result of parsed.data.results) {
    // Le GBIF arrive en texte (« 7400250 ») : on le convertit en nombre.
    const gbifId = Number(result.gbif?.id);
    // Sans identifiant GBIF valide, impossible de ranger l'espèce : on l'écarte.
    if (!Number.isInteger(gbifId) || gbifId <= 0) continue;

    candidates.push({
      gbifId,
      scientificName: result.species.scientificNameWithoutAuthor,
      commonName: result.species.commonNames?.[0] ?? null,
      genus: result.species.genus.scientificNameWithoutAuthor,
      family: result.species.family.scientificNameWithoutAuthor,
      score: result.score,
    });
  }

  // 3. On trie du plus sûr au moins sûr, et on garde les 3 premiers.
  candidates.sort((a, b) => b.score - a.score);

  return {
    source: "plantnet",
    modelVersion: parsed.data.version,
    candidates: candidates.slice(0, MAX_CANDIDATES),
    raw,
  };
}
