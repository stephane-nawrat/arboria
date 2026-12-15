import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";

type Props = {
  code: string; // ARB-0001
  onAnother: () => void;
};

/** La fiche est créée : son code, et la suite. Le lien vers la fiche arrive avec la PR 6. */
export function TreeCreated({ code, onAnother }: Props) {
  return (
    <section className="flex w-full flex-col items-center gap-4 text-center">
      <p className="text-muted-foreground">Fiche créée</p>
      <p className="font-mono text-3xl font-semibold">{code}</p>
      <div className="flex w-full flex-col gap-2">
        <Button size="lg" onClick={onAnother}>
          Photographier un autre arbre
        </Button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Retour à l&apos;accueil
        </Link>
      </div>
    </section>
  );
}
