// Seulement un type : effacé à la compilation
import type { MapTree } from "@/server/repository/trees";

/** Sans arbre, la carte s'ouvre sur la Provence, autour d'Aix. */
export const PROVENCE_CENTER: [number, number] = [43.53, 5.45]; // [latitude, longitude]
const PROVENCE_ZOOM = 10;
/** Un seul arbre : on s'en approche, sans zoomer jusqu'au brin d'herbe. */
export const MAX_FIT_ZOOM = 17;

export type InitialView =
  | { kind: "center"; center: [number, number]; zoom: number }
  | { kind: "fit"; bounds: [[number, number], [number, number]] };

/**
 * Où ouvrir la carte : le cadre qui contient tous les arbres, ou la Provence s'il n'y en a pas.
 * Leaflet compte en [latitude, longitude] (l'inverse de PostGIS, x = longitude).
 */
export function initialView(trees: MapTree[]): InitialView {
  if (trees.length === 0) {
    return { kind: "center", center: PROVENCE_CENTER, zoom: PROVENCE_ZOOM };
  }
  const latitudes = trees.map((tree) => tree.latitude);
  const longitudes = trees.map((tree) => tree.longitude);
  return {
    kind: "fit",
    bounds: [
      [Math.min(...latitudes), Math.min(...longitudes)], // coin sud-ouest
      [Math.max(...latitudes), Math.max(...longitudes)], // coin nord-est
    ],
  };
}

/** Le texte de la bulle d'un arbre. */
export function popupLabel(tree: MapTree): string {
  return tree.name ?? "Espèce inconnue";
}
