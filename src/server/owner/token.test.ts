import { describe, expect, test } from "vitest";

import { createOwnerToken, hashOwnerToken } from "./token";

describe("createOwnerToken", () => {
  test("deux secrets ne sont jamais identiques", () => {
    expect(createOwnerToken()).not.toBe(createOwnerToken());
  });

  test("le secret tient dans un cookie (base64url, 43 caractères)", () => {
    expect(createOwnerToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});

describe("hashOwnerToken", () => {
  test("même secret, même empreinte : on retrouve le propriétaire", () => {
    const token = createOwnerToken();
    expect(hashOwnerToken(token)).toBe(hashOwnerToken(token));
  });

  test("l'empreinte ne contient pas le secret", () => {
    const token = createOwnerToken();
    expect(hashOwnerToken(token)).not.toContain(token);
    expect(hashOwnerToken(token)).toMatch(/^[0-9a-f]{64}$/);
  });
});
