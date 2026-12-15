// src/lib/format.test.ts
import { describe, expect, test } from "vitest";

import { formatDate, formatPosition, formatTreeCount } from "./format";

describe("formatTreeCount", () => {
  test("0 et 1 sont au singulier en français", () => {
    expect(formatTreeCount(0)).toBe("0 arbre");
    expect(formatTreeCount(1)).toBe("1 arbre");
  });

  test("à partir de 2, au pluriel", () => {
    expect(formatTreeCount(2)).toBe("2 arbres");
  });
});

describe("formatDate", () => {
  test("une date en toutes lettres", () => {
    expect(formatDate(new Date("2026-12-15T10:00:00Z"))).toBe(
      "15 décembre 2026",
    );
  });

  test("0 h 30 à Aix (23 h 30 en UTC, la veille) reste le 15", () => {
    expect(formatDate(new Date("2026-12-14T23:30:00Z"))).toBe(
      "15 décembre 2026",
    );
  });
});

describe("formatPosition", () => {
  test("latitude puis longitude, en notation française", () => {
    expect(formatPosition(43.4419, 5.4659)).toBe("43,44190° N · 5,46590° E");
  });

  test("hémisphères sud et ouest", () => {
    expect(formatPosition(-33.86, -70.65)).toBe("33,86000° S · 70,65000° O");
  });
});
