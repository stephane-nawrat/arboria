import { describe, expect, it, vi } from "vitest";

import { geolocationMessage } from "./locate";
import { sendObservation } from "./send-observation";

const position = { longitude: 5.4697, latitude: 43.4546, accuracy: 8 };
const photo = new Blob(["octets"], { type: "image/jpeg" });

describe("sendObservation", () => {
  it("201 : rend l'observation, et le formulaire porte la photo et la position", async () => {
    const observation = {
      visitId: "v1",
      opinion: { status: "success", candidates: [] },
    };
    const fetchFn = vi.fn<typeof fetch>(async () =>
      Response.json(observation, { status: 201 }),
    );

    const result = await sendObservation(photo, position, fetchFn);

    expect(result).toEqual({ ok: true, observation });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("/api/observations");
    const form = init?.body as FormData;
    expect(form.get("photo")).toBeInstanceOf(Blob);
    expect(form.get("longitude")).toBe("5.4697");
    expect(form.get("latitude")).toBe("43.4546");
    expect(form.get("gpsAccuracy")).toBe("8");
  });

  it("400 : rend le message en français de l'API", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () =>
      Response.json(
        { error: "Le fichier n'est pas une image lisible." },
        { status: 400 },
      ),
    );

    expect(await sendObservation(photo, position, fetchFn)).toEqual({
      ok: false,
      message: "Le fichier n'est pas une image lisible.",
    });
  });

  it("500 sans corps : un message général", async () => {
    const fetchFn = vi.fn<typeof fetch>(
      async () => new Response(null, { status: 500 }),
    );

    expect(await sendObservation(photo, position, fetchFn)).toEqual({
      ok: false,
      message: "Une erreur est survenue : réessaie.",
    });
  });

  it("réseau coupé : un message clair, pas d'exception", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => {
      throw new TypeError("Failed to fetch");
    });

    expect(await sendObservation(photo, position, fetchFn)).toEqual({
      ok: false,
      message: "Pas de connexion : réessaie.",
    });
  });
});

describe("geolocationMessage", () => {
  it("un message pour chaque panne du GPS", () => {
    expect(geolocationMessage(1)).toMatch(/Autorise la localisation/);
    expect(geolocationMessage(2)).toMatch(/introuvable/);
    expect(geolocationMessage(3)).toMatch(/tarde/);
  });
});
