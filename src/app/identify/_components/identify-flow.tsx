"use client";

import { CameraIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import type { Observation } from "@/server/domain/observations";

import { compressPhoto, PhotoCompressionError } from "../_lib/compress-photo";
import { LocationError, readPosition } from "../_lib/locate";
import { sendObservation } from "../_lib/send-observation";

/** Les étapes de l'écran : une seule à la fois. */
type Step =
  | { kind: "idle" }
  | { kind: "working"; message: string }
  | { kind: "done"; observation: Observation }
  | { kind: "error"; message: string };

export function IdentifyFlow() {
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const inputRef = useRef<HTMLInputElement>(null);

  async function handlePhoto(file: File) {
    try {
      // Compression et GPS en même temps : l'attente totale est celle du plus long
      setStep({
        kind: "working",
        message: "Je prépare la photo et repère ta position…",
      });
      const [photo, position] = await Promise.all([
        compressPhoto(file),
        readPosition(),
      ]);

      setStep({ kind: "working", message: "Pl@ntNet analyse la feuille…" });
      const result = await sendObservation(photo, position);
      setStep(
        result.ok
          ? { kind: "done", observation: result.observation }
          : { kind: "error", message: result.message },
      );
    } catch (error) {
      // Nos erreurs portent un message prêt à afficher ; le reste est imprévu
      const message =
        error instanceof PhotoCompressionError || error instanceof LocationError
          ? error.message
          : "Une erreur est survenue : réessaie.";
      setStep({ kind: "error", message });
    }
  }

  const working = step.kind === "working";

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-6">
      {/* capture="environment" : l'appareil photo arrière, pas la galerie.
          La position envoyée est celle d'ici et maintenant : la photo doit l'être aussi. */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // permet de reprendre la même photo
          if (file) void handlePhoto(file);
        }}
      />

      <Button
        size="lg"
        disabled={working}
        onClick={() => inputRef.current?.click()}
      >
        <CameraIcon aria-hidden="true" />
        Photographier une feuille
      </Button>

      {/* aria-live : un lecteur d'écran annonce chaque changement d'étape */}
      <div aria-live="polite" className="w-full text-center">
        {working && <p className="text-muted-foreground">{step.message}</p>}
        {step.kind === "error" && (
          <p role="alert" className="text-destructive">
            {step.message}
          </p>
        )}
        {step.kind === "done" && (
          // Provisoire : l'écran « résultat » arrive au bloc C
          <pre className="overflow-x-auto rounded-md bg-muted p-3 text-left text-xs">
            {JSON.stringify(step.observation, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
