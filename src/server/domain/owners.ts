import "server-only";

import { z } from "zod";

import { createOwnerToken, hashOwnerToken } from "@/server/owner/token";
import { findOrCreateOwner } from "@/server/repository/owners";

/** Forme exacte d'un jeton fabriqué par createOwnerToken : 43 caractères base64url. */
const ownerTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export type RecognizedOwner = {
  ownerId: string;
  /** Rempli seulement si un nouveau jeton a été créé : il faut alors le poser dans le cookie. */
  newToken: string | null;
};

/**
 * Reconnaît le propriétaire d'un téléphone à partir du jeton de son cookie.
 * Jeton absent ou abîmé : on en crée un nouveau, sans erreur (le visiteur repart à zéro).
 */
export async function recognizeOwner(
  token: string | null | undefined,
): Promise<RecognizedOwner> {
  // Le cookie vient du téléphone : donnée extérieure, donc validée comme les autres
  const parsed = ownerTokenSchema.safeParse(token);

  if (parsed.success) {
    const ownerId = await findOrCreateOwner(hashOwnerToken(parsed.data));
    return { ownerId, newToken: null };
  }

  const newToken = createOwnerToken();
  const ownerId = await findOrCreateOwner(hashOwnerToken(newToken));
  return { ownerId, newToken };
}
