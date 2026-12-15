import { TreeIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { connection } from "next/server";

import { buttonVariants } from "@/components/ui/button";
import { formatTreeCount } from "@/lib/format";
import { getTreeCount } from "@/server/domain/trees";

export default async function Home() {
  // Attendre une vraie requête : le chiffre est lu à chaque visite, pas figé au build
  await connection();
  const count = await getTreeCount();

  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center gap-6 p-6">
      <h1 className="flex items-center gap-4 text-5xl font-semibold">
        <TreeIcon aria-hidden="true" className="size-16" />
        arboria
      </h1>
      <p className="max-w-sm text-center text-lg">
        Les arbres de Provence, photographiés et partagés sur une carte commune.
      </p>
      <p className="text-muted-foreground">
        {formatTreeCount(count)} sur la carte
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/identify" className={buttonVariants({ size: "lg" })}>
          Identifier un arbre
        </Link>
        <Link
          href="/map"
          className={buttonVariants({ size: "lg", variant: "outline" })}
        >
          Voir la carte
        </Link>
      </div>
    </main>
  );
}
