import { describe, expect, it } from "vitest";

import { formatScore, opinionMessage } from "./format-opinion";

// En français, une espace fine insécable précède « % » : \s la reconnaît
describe("formatScore", () => {
  it("arrondit au pour cent : 0,88012 → 88 %", () => {
    expect(formatScore(0.88012)).toMatch(/^88\s%$/);
  });

  it("sous 1 % : « < 1 % » plutôt que « 0 % »", () => {
    expect(formatScore(0.00563)).toMatch(/^<\s1\s%$/);
  });

  it("une certitude totale : 100 %", () => {
    expect(formatScore(1)).toMatch(/^100\s%$/);
  });
});

describe("opinionMessage", () => {
  it("un message par type de panne", () => {
    expect(opinionMessage("not_a_plant")).toMatch(/ne reconnaît pas de plante/);
    expect(opinionMessage("quota_exceeded")).toMatch(/limite du jour/);
    expect(opinionMessage("unavailable")).toMatch(/ne répond pas/);
    expect(opinionMessage("invalid_response")).toMatch(/illisible/);
  });
});
