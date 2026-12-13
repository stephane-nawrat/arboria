import { TreeIcon } from "@phosphor-icons/react/ssr";
import { connection } from "next/server";

import { Button } from "@/components/ui/button";
import { getTreeCount } from "@/server/domain/trees";

// Le français met le singulier à 0 et 1 : « 0 arbre », « 1 arbre », « 2 arbres »
const plural = new Intl.PluralRules("fr");

export default async function Home() {
  // Attendre une vraie requête : le chiffre est lu à chaque visite, pas figé au build
  await connection();
  const count = await getTreeCount();
  const label = plural.select(count) === "one" ? "arbre" : "arbres";

  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center gap-6 p-6">
      <h1 className="flex items-center gap-3 text-3xl font-semibold">
        <TreeIcon aria-hidden="true" className="size-12" />
        arboria
      </h1>
      <p className="text-muted-foreground">
        {count} {label} sur la carte
      </p>
      <Button size="lg">Découvrir l’application</Button>
    </main>
  );
}
