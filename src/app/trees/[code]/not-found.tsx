import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

/** Affichée quand la fiche appelle notFound() : code mal formé ou inconnu. */
export default function TreeNotFound() {
  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-2xl font-semibold">Arbre introuvable</h1>
      <p className="text-muted-foreground">Aucun arbre ne porte ce code.</p>
      <Link href="/" className={buttonVariants({ variant: "outline" })}>
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
