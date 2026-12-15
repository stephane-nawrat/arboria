"use client";

import { CameraIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import type { Answer } from "@/server/domain/decisions";
import type { Observation } from "@/server/domain/observations";

import { compressPhoto, PhotoCompressionError } from "../_lib/compress-photo";
import { LocationError, readPosition } from "../_lib/locate";
import { sendDecision } from "../_lib/send-decision";
import { sendObservation } from "../_lib/send-observation";
import { ResultCard } from "./result-card";
import { TreeCreated } from "./tree-created";

/** Les étapes de l'écran : une seule à la fois. */
type Step =
  | { kind: "idle" }
  | { kind: "working"; message: string }
  | { kind: "result"; observation: Observation; deciding: boolean }
  | { kind: "created"; code: string }
  | { kind: "error"; message: string };

export function IdentifyFlow() {
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const inputRef = useRef<HTMLInputElement>(null);
  // Verrou posé tout de suite : `disabled` n'arrive qu'au rendu suivant,
  // un double clic rapide passerait avant et enverrait deux réponses.
  const answering = useRef(false);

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
          ? { kind: "result", observation: result.observation, deciding: false }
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

  async function handleAnswer(observation: Observation, answer: Answer) {
    if (answering.current) return;
    answering.current = true;
    setStep({ kind: "result", observation, deciding: true });
    const result = await sendDecision(observation.visitId, answer);
    answering.current = false;
    setStep(
      result.ok
        ? { kind: "created", code: result.tree.code }
        : { kind: "error", message: result.message },
    );
  }

  const takePhoto = () => inputRef.current?.click();
  const working = step.kind === "working";
  // Le grand bouton ne s'affiche qu'au repos, en cours, ou après une erreur
  const showMainButton =
    step.kind === "idle" || working || step.kind === "error";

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

      {showMainButton && (
        <Button size="lg" disabled={working} onClick={takePhoto}>
          <CameraIcon aria-hidden="true" />
          Photographier une feuille
        </Button>
      )}

      {/* aria-live : un lecteur d'écran annonce chaque changement d'étape */}
      <div aria-live="polite" className="w-full text-center">
        {working && <p className="text-muted-foreground">{step.message}</p>}
        {step.kind === "error" && (
          <p role="alert" className="text-destructive">
            {step.message}
          </p>
        )}
        {step.kind === "result" && (
          <ResultCard
            opinion={step.observation.opinion}
            busy={step.deciding}
            onAnswer={(answer) => void handleAnswer(step.observation, answer)}
            onRetake={takePhoto}
          />
        )}
        {step.kind === "created" && (
          <TreeCreated code={step.code} onAnother={takePhoto} />
        )}
      </div>
    </div>
  );
}
