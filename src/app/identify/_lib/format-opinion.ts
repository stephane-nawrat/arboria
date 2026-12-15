// Seulement un type : effacé à la compilation
import type { IdentificationErrorKind } from "@/server/identification/types";

const percent = new Intl.NumberFormat("fr-FR", {
  style: "percent",
  maximumFractionDigits: 0,
});

/**
 * Certitude de Pl@ntNet (0 à 1), en pourcentage arrondi : 0,88012 → « 88 % ».
 * Sous 1 %, « < 1 % » plutôt que « 0 % », qui laisserait croire à une erreur.
 */
export function formatScore(score: number): string {
  if (score < 0.01) return `< ${percent.format(0.01)}`;
  return percent.format(score);
}

/**
 * Ce que l'écran dit quand Pl@ntNet n'a pas donné de propositions.
 * Un Record plutôt qu'un switch : si un type de panne s'ajoute, TypeScript exige son message.
 */
const OPINION_MESSAGES: Record<IdentificationErrorKind, string> = {
  not_a_plant: "Pl@ntNet ne reconnaît pas de plante sur cette photo.",
  quota_exceeded: "Pl@ntNet a atteint sa limite du jour : réessaie demain.",
  unavailable: "Pl@ntNet ne répond pas pour l'instant.",
  invalid_response: "La réponse de Pl@ntNet est illisible pour l'instant.",
};

export function opinionMessage(kind: IdentificationErrorKind): string {
  return OPINION_MESSAGES[kind];
}
