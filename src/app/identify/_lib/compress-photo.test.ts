import { describe, expect, it } from "vitest";

import { fitWithin } from "./compress-photo";

// Seul le calcul se teste ici : Node n'a pas de canvas.
// La compression elle-même se vérifie dans le navigateur (bloc B, puis Playwright).
describe("fitWithin", () => {
  it("paysage : 4000 × 3000 devient 1600 × 1200", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
  });

  it("portrait : 3000 × 4000 devient 1200 × 1600", () => {
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
  });

  it("une petite photo n'est jamais agrandie", () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it("les dimensions restent des entiers", () => {
    const size = fitWithin(4032, 3023); // proportions d'un vrai téléphone
    expect(Number.isInteger(size.width)).toBe(true);
    expect(Number.isInteger(size.height)).toBe(true);
    expect(size).toEqual({ width: 1600, height: 1200 });
  });
});
