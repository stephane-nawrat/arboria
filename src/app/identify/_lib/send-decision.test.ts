import { describe, expect, it, vi } from "vitest";

import { sendDecision } from "./send-decision";

const visitId = "30a5098b-dcef-4d22-9b41-021c7516ed9c";

describe("sendDecision", () => {
  it("201 : rend la fiche créée, et n'envoie que la réponse", async () => {
    const tree = { id: "t1", code: "ARB-0001" };
    const fetchFn = vi.fn<typeof fetch>(async () =>
      Response.json(tree, { status: 201 }),
    );

    expect(await sendDecision(visitId, "accepted", fetchFn)).toEqual({
      ok: true,
      tree,
    });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`/api/visits/${visitId}/decision`);
    expect(JSON.parse(String(init?.body))).toEqual({ answer: "accepted" });
  });

  it("409 : rend le message de l'API", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () =>
      Response.json(
        { error: "Cette visite a déjà reçu une réponse." },
        { status: 409 },
      ),
    );

    expect(await sendDecision(visitId, "unknown", fetchFn)).toEqual({
      ok: false,
      message: "Cette visite a déjà reçu une réponse.",
    });
  });

  it("réseau coupé : un message clair, pas d'exception", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => {
      throw new TypeError("Failed to fetch");
    });

    expect(await sendDecision(visitId, "unknown", fetchFn)).toEqual({
      ok: false,
      message: "Pas de connexion : réessaie.",
    });
  });
});
