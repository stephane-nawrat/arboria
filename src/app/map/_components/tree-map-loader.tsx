"use client";

import dynamic from "next/dynamic";

// ssr: false n'est permis que dans un composant client (doc Next 16, guides/lazy-loading.md)
const TreeMap = dynamic(() => import("./tree-map"), {
  ssr: false,
  loading: () => (
    <p className="p-6 text-center text-muted-foreground">
      Chargement de la carte…
    </p>
  ),
});

export { TreeMap };
