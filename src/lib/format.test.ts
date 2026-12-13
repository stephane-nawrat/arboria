// src/lib/format.test.ts
import { describe, expect, test } from "vitest";

import { formatTreeCount } from "./format";

describe("formatTreeCount", () => {
  test("0 et 1 sont au singulier en français", () => {
    expect(formatTreeCount(0)).toBe("0 arbre");
    expect(formatTreeCount(1)).toBe("1 arbre");
  });

  test("à partir de 2, au pluriel", () => {
    expect(formatTreeCount(2)).toBe("2 arbres");
  });
});
