import { describe, expect, it } from "vitest";

import { initialView, popupLabel, PROVENCE_CENTER } from "./map-view";

const platane = {
  code: "ARB-0001",
  longitude: 5.4659,
  latitude: 43.4419,
  name: "Platane à feuilles d'Érable",
};
const inconnu = {
  code: "ARB-0002",
  longitude: 5.45,
  latitude: 43.53,
  name: null,
};

describe("initialView", () => {
  it("sans arbre : la Provence, autour d'Aix", () => {
    expect(initialView([])).toEqual({
      kind: "center",
      center: PROVENCE_CENTER,
      zoom: 10,
    });
  });

  it("un arbre : un cadre réduit à lui seul, en [latitude, longitude]", () => {
    expect(initialView([platane])).toEqual({
      kind: "fit",
      bounds: [
        [43.4419, 5.4659],
        [43.4419, 5.4659],
      ],
    });
  });

  it("plusieurs arbres : le cadre qui les contient tous", () => {
    expect(initialView([platane, inconnu])).toEqual({
      kind: "fit",
      bounds: [
        [43.4419, 5.45],
        [43.53, 5.4659],
      ],
    });
  });
});

describe("popupLabel", () => {
  it("le nom de l'espèce, ou « Espèce inconnue »", () => {
    expect(popupLabel(platane)).toBe("Platane à feuilles d'Érable");
    expect(popupLabel(inconnu)).toBe("Espèce inconnue");
  });
});
