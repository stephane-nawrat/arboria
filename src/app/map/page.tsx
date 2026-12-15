import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { buttonVariants } from "@/components/ui/button";
import { formatTreeCount } from "@/lib/format";
import { getMapTrees } from "@/server/domain/trees";

import { TreeMap } from "./_components/tree-map-loader";

export const metadata: Metadata = { title: "Carte · arboria" };

export default async function MapPage() {
  // Attendre une vraie requête : la carte montre les arbres d'aujourd'hui, pas ceux du build
  await connection();
  const trees = await getMapTrees(); // quatre champs par arbre : tout ce qui part est public

  return (
    <main className="flex h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 p-3">
        <h1 className="text-lg font-semibold">
          Carte ·{" "}
          <span className="font-normal">{formatTreeCount(trees.length)}</span>
        </h1>
        <Link href="/identify" className={buttonVariants({ size: "sm" })}>
          Identifier un arbre
        </Link>
      </header>
      {/* La carte prend toute la hauteur restante */}
      <div className="min-h-0 flex-1">
        <TreeMap trees={trees} />
      </div>
    </main>
  );
}
