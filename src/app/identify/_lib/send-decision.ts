// Seulement des types : effacés à la compilation
import type { Answer } from "@/server/domain/decisions";
import type { CreatedTree } from "@/server/repository/trees";

export type DecisionResult =
  { ok: true; tree: CreatedTree } | { ok: false; message: string };

const GENERIC_ERROR = "Une erreur est survenue : réessaie.";

/**
 * Envoie ta réponse (« accepted » ou « unknown ») pour une visite, et traduit la réponse.
 * Le téléphone n'envoie aucun nom d'espèce : le serveur relit l'avis enregistré.
 */
export async function sendDecision(
  visitId: string,
  answer: Answer,
  fetchFn: typeof fetch = fetch,
): Promise<DecisionResult> {
  let response: Response;
  try {
    response = await fetchFn(
      `/api/visits/${encodeURIComponent(visitId)}/decision`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answer }),
      },
    );
  } catch {
    return { ok: false, message: "Pas de connexion : réessaie." };
  }

  if (response.status === 201) {
    return { ok: true, tree: (await response.json()) as CreatedTree };
  }

  const body: unknown = await response.json().catch(() => null);
  const message =
    body &&
    typeof body === "object" &&
    "error" in body &&
    typeof body.error === "string"
      ? body.error
      : GENERIC_ERROR;
  return { ok: false, message };
}
