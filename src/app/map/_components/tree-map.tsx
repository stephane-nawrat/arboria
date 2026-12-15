"use client";

// Ce fichier n'est chargé que dans le navigateur (voir tree-map-loader.tsx) :
// Leaflet lit `window` dès son import, ce qui ferait planter le rendu serveur.
import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useEffect, useRef } from "react";

import type { MapTree } from "@/server/repository/trees";

import { initialView, MAX_FIT_ZOOM, popupLabel } from "../_lib/map-view";

// Règles d'OpenStreetMap : cette adresse exacte, en HTTPS, écrite à un seul endroit.
// Source : operations.osmfoundation.org/policies/tiles (vérifié le 2026-12-15)
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
// Attribution obligatoire et visible. Texte écrit par nous : aucun risque de l'insérer en HTML.
const ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/**
 * Le contenu d'une bulle, construit élément par élément.
 * textContent, jamais du HTML en texte : un nom piégé (« <script>… ») reste du texte.
 */
function popupContent(tree: MapTree): HTMLElement {
  const box = document.createElement("div");
  const name = document.createElement("p");
  name.textContent = popupLabel(tree);
  const link = document.createElement("a");
  link.href = `/trees/${encodeURIComponent(tree.code)}`;
  link.textContent = tree.code;
  box.append(name, link);
  return box;
}

export default function TreeMap({ trees }: { trees: MapTree[] }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!container.current) return;

    const map = L.map(container.current);
    L.tileLayer(TILE_URL, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);

    // La vue d'abord : Leaflet ne dessine un point qu'une fois la carte prête (whenReady),
    // et data-code ci-dessous a besoin du dessin.
    const view = initialView(trees);
    if (view.kind === "center") {
      map.setView(view.center, view.zoom);
    } else {
      map.fitBounds(view.bounds, { padding: [40, 40], maxZoom: MAX_FIT_ZOOM });
    }

    for (const tree of trees) {
      // Des cercles plutôt que les épingles : celles-ci sont des images que le build casse
      const marker = L.circleMarker([tree.latitude, tree.longitude], {
        radius: 8,
        color: "#1f5f2b",
        fillColor: "#3c9a4c",
        fillOpacity: 0.85,
        weight: 2,
      })
        .bindPopup(popupContent(tree))
        .addTo(map);
      // Le code sur le dessin du point (invisible) : le test de bout en bout vise ainsi son arbre.
      // Seul crochet de test dans l'appli (docs/conventions.md).
      marker.getElement()?.setAttribute("data-code", tree.code);
    }

    // Nettoyage : sans lui, le double montage de React (en développement) lève
    // « Map container is already initialized »
    return () => {
      map.remove();
    };
  }, [trees]);

  return (
    <div
      ref={container}
      className="h-full w-full"
      aria-label="Carte des arbres"
    />
  );
}
