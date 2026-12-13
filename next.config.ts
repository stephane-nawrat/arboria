import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ne pas laisser `next dev` écrire dans notre AGENTS.md
  agentRules: false,
  experimental: {
    // Pas de consignes de mise à jour automatiques pour l'IA
    agentUpgrade: false,
  },

  /* config options here */
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
