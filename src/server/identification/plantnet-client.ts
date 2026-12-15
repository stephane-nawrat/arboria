import "server-only";

import { translatePlantnet } from "./plantnet-translate";
import { PLANTNET_DEFAULT_URL } from "./plantnet-url";
import { IdentificationError, type IdentificationResult } from "./types";

/** Au-delà, on abandonne : l'utilisateur attend devant son écran. */
const TIMEOUT_MS = 15_000;

/**
 * Envoie une photo de feuille à Pl@ntNet et rend ses propositions dans le format commun.
 * La clé et l'adresse sont passées en paramètres : ce fichier ne lit pas l'environnement,
 * il est donc facile à tester. L'adresse est vérifiée avant (plantnet-url.ts).
 */
export async function identifyWithPlantnet(
  photo: Blob,
  apiKey: string,
  endpoint: string = PLANTNET_DEFAULT_URL,
): Promise<IdentificationResult> {
  // 1. L'adresse : la clé et la langue voyagent dans l'URL (c'est l'API qui l'impose).
  // Attention : cette URL contient la clé, on ne doit jamais l'écrire dans les logs.
  const url = new URL(endpoint);
  url.searchParams.set("api-key", apiKey);
  url.searchParams.set("lang", "fr");

  // 2. Le colis : la photo et l'organe photographié, comme un formulaire avec fichier.
  const body = new FormData();
  body.append("images", photo);
  body.append("organs", "leaf");

  // 3. L'envoi. Si le réseau tombe ou si Pl@ntNet met trop de temps, fetch lève une erreur.
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    // Seulement le NOM de l'erreur (TimeoutError : notre délai ; TypeError : réseau, DNS).
    // Jamais son message ni sa cause : ils peuvent contenir l'URL, donc la clé.
    const name = error instanceof Error ? error.name : "inconnue";
    throw new IdentificationError(
      "unavailable",
      `Pl@ntNet ne répond pas (${name})`,
    );
  }

  // 4. Le code de retour dit comment ça s'est passé, avant même de lire la réponse.
  if (response.status === 404) {
    throw new IdentificationError("not_a_plant", "Aucune plante reconnue");
  }
  if (response.status === 429) {
    throw new IdentificationError("quota_exceeded", "Quota du jour épuisé");
  }
  if (!response.ok) {
    throw new IdentificationError(
      "unavailable",
      `Pl@ntNet a répondu ${response.status}`,
    );
  }

  // 5. Tout va bien : on lit le JSON et on le confie au traducteur.
  return translatePlantnet(await response.json());
}
