import { TreeIcon } from "@phosphor-icons/react/ssr";

import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center gap-6 p-6">
      <h1 className="flex items-center gap-3 text-3xl font-semibold">
        <TreeIcon aria-hidden="true" className="size-12" />
        arboria
      </h1>
      <Button size="lg">Découvrir l’application</Button>
    </main>
  );
}
