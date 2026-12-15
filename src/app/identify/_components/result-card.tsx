"use client";

import { Button } from "@/components/ui/button";
import type { Answer } from "@/server/domain/decisions";
import type { Opinion } from "@/server/domain/observations";

import { formatScore, opinionMessage } from "../_lib/format-opinion";

type Props = {
  opinion: Opinion;
  busy: boolean; // une réponse part : boutons désactivés (pas de double clic)
  onAnswer: (answer: Answer) => void;
  onRetake: () => void;
};

/** L'avis de Pl@ntNet, et ta réponse : confirmer la meilleure proposition, ou « je ne sais pas ». */
export function ResultCard({ opinion, busy, onAnswer, onRetake }: Props) {
  // Pl@ntNet a échoué, ou n'a rien proposé : on peut quand même documenter l'arbre
  if (opinion.status === "error" || opinion.candidates.length === 0) {
    const message =
      opinion.status === "error"
        ? opinionMessage(opinion.kind)
        : "Pl@ntNet n'a proposé aucune espèce.";
    return (
      <section className="flex w-full flex-col items-center gap-4 text-center">
        <p>{message}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button disabled={busy} onClick={onRetake}>
            Reprendre une photo
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => onAnswer("unknown")}
          >
            Je ne sais pas
          </Button>
        </div>
      </section>
    );
  }

  const [best, ...others] = opinion.candidates;
  const bestName = best.commonName ?? best.scientificName;

  return (
    <section className="flex w-full flex-col items-center gap-4 text-center">
      <p className="text-muted-foreground">Pl@ntNet propose :</p>
      <div>
        <p className="text-2xl font-semibold">{bestName}</p>
        <p className="italic text-muted-foreground">{best.scientificName}</p>
        <p className="mt-1 text-lg">{formatScore(best.score)}</p>
      </div>

      {/* Pour information : choisir une autre piste, c'est « corriger » (étape 3) */}
      {others.length > 0 && (
        <div className="w-full text-sm text-muted-foreground">
          <p>Autres pistes :</p>
          <ul>
            {others.map((candidate) => (
              <li key={candidate.gbifId}>
                {candidate.commonName ?? candidate.scientificName} ·{" "}
                {formatScore(candidate.score)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Le bouton nomme l'espèce : on sait exactement ce que l'on confirme */}
      <div className="flex w-full flex-col gap-2">
        <Button size="lg" disabled={busy} onClick={() => onAnswer("accepted")}>
          Confirmer : {bestName}
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => onAnswer("unknown")}
        >
          Je ne sais pas
        </Button>
      </div>
    </section>
  );
}
