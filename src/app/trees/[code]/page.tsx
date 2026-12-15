import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { formatDate, formatPosition } from "@/lib/format";
import { getTreeByCode } from "@/server/domain/trees";

// Le titre de l'onglet : le code seul, sans lire la base une seconde fois pour rien
export async function generateMetadata(
  props: PageProps<"/trees/[code]">,
): Promise<Metadata> {
  const { code } = await props.params;
  return { title: `${code} · arboria` };
}

/** La fiche publique d'un arbre. Jamais le propriétaire. */
export default async function TreePage(props: PageProps<"/trees/[code]">) {
  const { code } = await props.params; // Next 16 : params est une promesse
  const tree = await getTreeByCode(code); // validé avant toute requête
  // Code mal formé ou inconnu : page « introuvable » (not-found.tsx), code HTTP 404
  if (!tree) notFound();

  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <p className="font-mono text-4xl font-semibold">{tree.code}</p>

      {tree.species ? (
        <div>
          <h1 className="text-2xl font-semibold">
            {tree.species.commonName ?? tree.species.scientificName}
          </h1>
          <p className="italic text-muted-foreground">
            {tree.species.scientificName}
          </p>
        </div>
      ) : (
        <h1 className="text-2xl font-semibold">Espèce inconnue</h1>
      )}

      <dl className="grid gap-1 text-sm">
        <div>
          <dt className="inline text-muted-foreground">Position : </dt>
          <dd className="inline">
            {formatPosition(tree.latitude, tree.longitude)}
          </dd>
        </div>
        <div>
          <dt className="inline text-muted-foreground">Documenté le </dt>
          <dd className="inline">{formatDate(tree.createdAt)}</dd>
        </div>
      </dl>

      <Link href="/" className={buttonVariants({ variant: "outline" })}>
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
