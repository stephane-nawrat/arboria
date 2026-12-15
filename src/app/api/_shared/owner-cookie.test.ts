import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it } from "vitest";

import { OWNER_COOKIE, readOwnerToken, setOwnerCookie } from "./owner-cookie";

describe("setOwnerCookie", () => {
  it("pose le jeton avec les options de sécurité", () => {
    const response = NextResponse.json({});
    setOwnerCookie(response, "jeton-test");

    const header = response.headers.get("set-cookie") ?? "";
    expect(header).toContain(`${OWNER_COOKIE}=jeton-test`);
    expect(header).toContain("HttpOnly");
    expect(header).toContain("Secure");
    expect(header).toMatch(/SameSite=lax/i);
    expect(header).toContain("Path=/");
    expect(header).toContain("Max-Age=34560000"); // 400 jours en secondes
  });
});

describe("readOwnerToken", () => {
  it("relit le jeton dans l'en-tête Cookie", () => {
    const request = new NextRequest("http://localhost/api/test", {
      headers: { cookie: `autre=x; ${OWNER_COOKIE}=jeton-test` },
    });

    expect(readOwnerToken(request)).toBe("jeton-test");
  });

  it("rend null sans cookie", () => {
    const request = new NextRequest("http://localhost/api/test");

    expect(readOwnerToken(request)).toBeNull();
  });
});
