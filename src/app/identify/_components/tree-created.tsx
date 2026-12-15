import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";

type Props = {
  code: string; // ARB-0001
  onAnother: () => void;
};

/** La fiche est créée : son code, le lien vers elle, et la suite. */
export function TreeCreated({ code, onAnother }: Props) {
  return (
    <section className="flex w-full flex-col items-center gap-4 text-center">
      <p className="text-muted-foreground">Fiche créée</p>
      <p className="font-mono text-3xl font-semibold">{code}</p>
      <div className="flex w-full flex-col gap-2">
        <Link
          href={`/trees/${code}`}
          className={buttonVariants({ size: "lg" })}
        >
          Voir la fiche
        </Link>
        <Button variant="outline" onClick={onAnother}>
          Photographier un autre arbre
        </Button>
        <Link href="/" className={buttonVariants({ variant: "ghost" })}>
          Retour à l&apos;accueil
        </Link>
      </div>
    </section>
  );
}
