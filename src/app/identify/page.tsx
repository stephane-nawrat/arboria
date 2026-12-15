import type { Metadata } from "next";

import { IdentifyFlow } from "./_components/identify-flow";

export const metadata: Metadata = { title: "Identifier un arbre · arboria" };

export default function IdentifyPage() {
  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-3xl font-semibold">Identifier un arbre</h1>
      <p className="max-w-sm text-center text-muted-foreground">
        Photographie une feuille de l&apos;arbre, sur place : sa position sera
        celle de ton téléphone.
      </p>
      <IdentifyFlow />
    </main>
  );
}
