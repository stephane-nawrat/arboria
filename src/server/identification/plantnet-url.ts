import { z } from "zod";

// Source : https://my.plantnet.org/doc/api/identify (vérifié le 2026-12-14)
export const PLANTNET_DEFAULT_URL =
  "https://my-api.plantnet.org/v2/identify/all";

/** Les seules machines vers lesquelles l'adresse peut être détournée : celle-ci. */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

// Une adresse http(s) qui vise cette machine. URL() découpe l'adresse :
// « http://localhost.evil.com » a pour hôte « localhost.evil.com », donc refusé.
const localUrlSchema = z
  .url({ protocol: /^https?$/ })
  // zod 4 lance le refine même si la vérification url a échoué : on revérifie avant new URL()
  .refine(
    (value) => URL.canParse(value) && LOCAL_HOSTS.has(new URL(value).hostname),
  );

/**
 * L'adresse de Pl@ntNet à utiliser (variable PLANTNET_URL).
 * Absente ou vide : la vraie. Présente : seulement vers cette machine (faux Pl@ntNet des tests).
 * La clé voyage dans l'adresse : une adresse ailleurs pourrait l'envoyer à n'importe qui,
 * donc on refuse de démarrer plutôt que de deviner.
 */
export function resolvePlantnetUrl(value: string | undefined): string {
  if (value === undefined || value.trim() === "") return PLANTNET_DEFAULT_URL;
  const parsed = localUrlSchema.safeParse(value.trim());
  if (!parsed.success) {
    // L'adresse n'est pas un secret (la clé n'y est pas encore) : on peut la citer
    throw new Error(
      `PLANTNET_URL refusée (${value}) : seule une adresse http(s) vers localhost est permise`,
    );
  }
  return parsed.data;
}
