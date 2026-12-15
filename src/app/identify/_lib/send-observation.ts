// Seulement un type : effacé à la compilation, aucun code serveur n'arrive au navigateur
import type { Observation } from "@/server/domain/observations";

import type { PhonePosition } from "./locate";

export type SendResult =
  { ok: true; observation: Observation } | { ok: false; message: string };

const GENERIC_ERROR = "Une erreur est survenue : réessaie.";

/**
 * Envoie la photo et la position à l'API, et traduit la réponse pour l'écran.
 * `fetchFn` est le vrai fetch par défaut ; les tests passent une doublure.
 */
export async function sendObservation(
  photo: Blob,
  position: PhonePosition,
  fetchFn: typeof fetch = fetch,
): Promise<SendResult> {
  const form = new FormData();
  form.append("photo", photo, "feuille.jpg");
  form.append("longitude", String(position.longitude));
  form.append("latitude", String(position.latitude));
  form.append("gpsAccuracy", String(position.accuracy));

  let response: Response;
  try {
    response = await fetchFn("/api/observations", {
      method: "POST",
      body: form,
    });
  } catch {
    return { ok: false, message: "Pas de connexion : réessaie." };
  }

  if (response.status === 201) {
    return { ok: true, observation: (await response.json()) as Observation };
  }

  // L'API rend { error: "message en français" } ; sinon (500…), un message général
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
