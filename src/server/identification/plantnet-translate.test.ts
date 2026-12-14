import { describe, expect, it } from "vitest";

import platane from "./fixtures/plantnet-success.json";
import { translatePlantnet } from "./plantnet-translate";
import { IdentificationError } from "./types";

describe("translatePlantnet", () => {
  // La vraie réponse de Pl@ntNet pour la photo de platane (tmp/feuille1.png).
  const result = translatePlantnet(platane);

  it("garde 3 propositions au plus, la plus sûre en premier", () => {
    expect(result.candidates).toHaveLength(3);
    expect(result.candidates[0].score).toBeGreaterThan(
      result.candidates[1].score,
    );
  });

  it("traduit le platane dans le format commun", () => {
    expect(result.candidates[0]).toEqual({
      gbifId: 7400250, // un nombre, plus du texte
      scientificName: "Platanus × hispanica",
      commonName: "Platane à feuilles d'Érable",
      genus: "Platanus",
      family: "Platanaceae",
      score: 0.87938,
    });
  });

  it("note le moteur, sa version et garde la réponse brute", () => {
    expect(result.source).toBe("plantnet");
    expect(result.modelVersion).toBe("2026-03-20 (7.5)");
    expect(result.raw).toBe(platane);
  });

  it("écarte une proposition sans identifiant GBIF", () => {
    const sansGbif = {
      version: "test",
      results: [{ ...platane.results[0], gbif: undefined }],
    };
    expect(translatePlantnet(sansGbif).candidates).toEqual([]);
  });

  it("met null quand il n'y a pas de nom commun", () => {
    const sansNom = {
      version: "test",
      results: [
        {
          ...platane.results[0],
          species: { ...platane.results[0].species, commonNames: [] },
        },
      ],
    };
    expect(translatePlantnet(sansNom).candidates[0].commonName).toBeNull();
  });

  it("refuse une réponse qui n'a pas la forme attendue", () => {
    expect(() => translatePlantnet({ hello: "world" })).toThrow(
      IdentificationError,
    );
  });
});
