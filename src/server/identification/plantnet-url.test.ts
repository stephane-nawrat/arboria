import { describe, expect, it } from "vitest";

import { PLANTNET_DEFAULT_URL, resolvePlantnetUrl } from "./plantnet-url";

describe("resolvePlantnetUrl", () => {
  it.each([undefined, "", "   "])(
    "sans valeur (%j) : la vraie adresse",
    (value) => {
      expect(resolvePlantnetUrl(value)).toBe(PLANTNET_DEFAULT_URL);
    },
  );

  it.each([
    "http://localhost:3101/v2/identify/all",
    "http://127.0.0.1:3101/v2/identify/all",
    "http://[::1]:3101/v2/identify/all",
    "https://localhost/v2/identify/all",
  ])("accepte cette machine : %s", (value) => {
    expect(resolvePlantnetUrl(value)).toBe(value);
  });

  it.each([
    "https://example.com/v2/identify/all", // une autre machine
    "http://localhost.evil.com/v2/identify/all", // un piège : l'hôte n'est pas localhost
    "http://evil.com/?localhost", // localhost ailleurs que dans l'hôte
    "file:///etc/passwd", // un protocole étranger
    "ftp://localhost/", // idem
    "pas une adresse",
  ])("refuse : %s", (value) => {
    expect(() => resolvePlantnetUrl(value)).toThrow(/PLANTNET_URL refusée/);
  });
});
