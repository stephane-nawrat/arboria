import { afterEach, describe, expect, it, vi } from "vitest";

import platane from "./fixtures/plantnet-success.json";
import { identifyWithPlantnet } from "./plantnet-client";
import { PLANTNET_DEFAULT_URL } from "./plantnet-url";

// On remplace fetch par une doublure : pas de réseau, pas de quota consommé.
function fakePlantnet(response: Response | Error) {
  const fetchMock = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const photo = new Blob(["fausse image"], { type: "image/jpeg" });

describe("identifyWithPlantnet", () => {
  afterEach(() => {
    vi.unstubAllGlobals(); // on remet le vrai fetch après chaque test
  });

  it("envoie la photo à Pl@ntNet, en français, avec la clé", async () => {
    const fetchMock = fakePlantnet(Response.json(platane));

    await identifyWithPlantnet(photo, "cle-de-test");

    const [url, options] = fetchMock.mock.calls[0] as unknown as [
      URL,
      RequestInit,
    ];
    // Sans adresse donnée : la vraie
    expect(url.origin + url.pathname).toBe(PLANTNET_DEFAULT_URL);
    expect(url.searchParams.get("api-key")).toBe("cle-de-test");
    expect(url.searchParams.get("lang")).toBe("fr");
    expect(options.method).toBe("POST");
    expect((options.body as FormData).get("organs")).toBe("leaf");
  });

  it("envoie à l'adresse reçue, avec la clé et la langue", async () => {
    const fetchMock = fakePlantnet(Response.json(platane));

    await identifyWithPlantnet(
      photo,
      "cle-de-test",
      "http://localhost:3101/v2/identify/all",
    );

    const [url] = fetchMock.mock.calls[0] as unknown as [URL];
    expect(url.origin + url.pathname).toBe(
      "http://localhost:3101/v2/identify/all",
    );
    expect(url.searchParams.get("api-key")).toBe("cle-de-test");
    expect(url.searchParams.get("lang")).toBe("fr");
  });

  it("rend le platane dans le format commun", async () => {
    fakePlantnet(Response.json(platane));

    const result = await identifyWithPlantnet(photo, "cle-de-test");

    expect(result.candidates[0].gbifId).toBe(7400250);
  });

  it.each([
    [404, "not_a_plant"],
    [429, "quota_exceeded"],
    [500, "unavailable"],
  ])("traduit le code %i en erreur « %s »", async (status, kind) => {
    fakePlantnet(new Response(null, { status }));

    await expect(
      identifyWithPlantnet(photo, "cle-de-test"),
    ).rejects.toMatchObject({ kind });
  });

  it("signale une panne de réseau, avec le nom de l'erreur", async () => {
    fakePlantnet(new TypeError("fetch failed"));

    await expect(
      identifyWithPlantnet(photo, "cle-de-test"),
    ).rejects.toMatchObject({
      kind: "unavailable",
      message: "Pl@ntNet ne répond pas (TypeError)",
    });
  });

  it("distingue le délai dépassé (TimeoutError)", async () => {
    // C'est l'erreur que lève AbortSignal.timeout quand les 15 s sont passées
    fakePlantnet(new DOMException("signal timed out", "TimeoutError"));

    await expect(
      identifyWithPlantnet(photo, "cle-de-test"),
    ).rejects.toMatchObject({
      message: "Pl@ntNet ne répond pas (TimeoutError)",
    });
  });

  it("le message ne contient jamais la clé, même si l'erreur d'origine la cite", async () => {
    const secret = "cle-secrete-123";
    fakePlantnet(
      new TypeError(
        `fetch failed: https://my-api.plantnet.org/v2/identify/all?api-key=${secret}`,
      ),
    );

    const error = await identifyWithPlantnet(photo, secret).catch((e) => e);

    expect(error.message).not.toContain(secret);
  });

  it("garde le code HTTP dans le détail", async () => {
    fakePlantnet(new Response(null, { status: 401 }));

    await expect(
      identifyWithPlantnet(photo, "cle-de-test"),
    ).rejects.toMatchObject({
      kind: "unavailable",
      message: "Pl@ntNet a répondu 401",
    });
  });
});
